// Gift Memory — send-reminders Edge Function
// pg_cron her 15 dakikada bir çağırır (bkz. supabase/migrations/*_schedule_reminders.sql).
// 1) claim_due_reminders(): vadesi gelen hatırlatmaları TEKRARSIZ olarak talep eder ve
//    uygulama içi bildirim kayıtlarını oluşturur (notification_log birincil anahtarı).
// 2) iOS/Android: Expo Push Service; Web: Web Push (VAPID).
// 3) Geçersiz cihaz kayıtları temizlenir.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

import { buildMessage, chunk, type DueRow } from './messages.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function secretKeys(): string[] {
  const keys: string[] = [];
  const json = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (json) {
    try {
      keys.push(...(Object.values(JSON.parse(json)) as string[]));
    } catch {
      // yoksay
    }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) keys.push(legacy);
  return keys;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  // Yalnızca zamanlayıcı (secret key ile) çağırabilir
  const keys = secretKeys();
  const provided = req.headers.get('apikey') ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!provided || !keys.includes(provided)) return new Response('Unauthorized', { status: 401 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, keys[0], { auth: { persistSession: false } });

  const { data, error } = await db.rpc('claim_due_reminders');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const due = (data ?? []) as DueRow[];
  if (due.length === 0) return Response.json({ claimed: 0 });

  const userIds = [...new Set(due.map((d) => d.user_id))];
  const [{ data: tokens }, { data: subs }] = await Promise.all([
    db.from('push_tokens').select('token,user_id').in('user_id', userIds),
    db.from('web_push_subscriptions').select('endpoint,p256dh,auth,user_id').in('user_id', userIds),
  ]);

  // ---- iOS / Android (Expo Push)
  const expoMessages = due.flatMap((row) => {
    const m = buildMessage(row);
    return (tokens ?? [])
      .filter((t) => t.user_id === row.user_id)
      .map((t) => ({
        to: t.token,
        title: m.title,
        body: m.body,
        sound: 'default',
        channelId: 'reminders',
        data: { url: m.url, notificationId: row.notification_id },
      }));
  });
  let expoSent = 0;
  const deadTokens: string[] = [];
  for (const batch of chunk(expoMessages, 100)) {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(batch),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    json.data?.forEach((ticket, i) => {
      if (ticket.status === 'ok') expoSent++;
      else if (ticket.details?.error === 'DeviceNotRegistered') deadTokens.push(batch[i].to);
    });
  }
  if (deadTokens.length) await db.from('push_tokens').delete().in('token', deadTokens);

  // ---- Web Push
  let webSent = 0;
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@example.com';
  if (publicKey && privateKey && subs?.length) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    const deadEndpoints: string[] = [];
    for (const row of due) {
      const payload = JSON.stringify(buildMessage(row));
      for (const s of subs.filter((x) => x.user_id === row.user_id)) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
            TTL: 60 * 60 * 24,
          });
          webSent++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) deadEndpoints.push(s.endpoint);
        }
      }
    }
    if (deadEndpoints.length) await db.from('web_push_subscriptions').delete().in('endpoint', deadEndpoints);
  }

  return Response.json({ claimed: due.length, expoSent, webSent, removedTokens: deadTokens.length });
});
