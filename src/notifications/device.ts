// Native (iOS/Android) cihaz bildirimleri.
// - Supabase bağlıyken: Expo push token sunucuya kaydedilir; sunucu zamanlayıcısı push gönderir.
// - Demo modunda: hatırlatmalar cihazda yerel olarak planlanır (uygulama kapalıyken de çalışır).
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { occasionName } from '@/components/gm/labels';
import { addDays, todayISO } from '@/domain/dates';
import { dueReminders } from '@/domain/occasions';
import { supabase } from '@/lib/supabase';
import { format } from '@/i18n/translations';

import type { DeviceContext, DeviceStatus, EnableResult } from './types';

const CHANNEL_ID = 'reminders';
const LOCAL_SCHEDULE_DAYS = 60; // iOS en fazla 64 bekleyen yerel bildirime izin verir

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Reminders',
      importance: AndroidImportance.HIGH,
    });
  }
}

function projectId(): string | undefined {
  return Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
}

export async function getDeviceStatus({ session }: DeviceContext): Promise<DeviceStatus> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'denied') return 'denied';
  if (session.mode === 'supabase' && !projectId()) return 'needs-build';
  return status === 'granted' ? 'enabled' : 'available';
}

export async function enableDeviceNotifications(ctx: DeviceContext): Promise<EnableResult> {
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return { status: 'denied' };

  if (ctx.session.mode === 'supabase') {
    const id = projectId();
    if (!id) return { status: 'needs-build' };
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    const { error } = await supabase!.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (error) throw error;
    return { status: 'enabled' };
  }
  return { status: 'enabled', scheduled: await syncLocalSchedule(ctx) };
}

/**
 * Demo modu: önümüzdeki günlerin hatırlatmalarını cihazda planlar.
 * Her çağrıda baştan kurulur, böylece silinen/değişen özel günler yinelenmez.
 */
export async function syncLocalSchedule({ session, repos, t }: DeviceContext): Promise<number> {
  if (session.mode !== 'demo') return 0;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return 0;
  const [settings, occasions, people] = await Promise.all([
    repos.notifications.getSettings(),
    repos.occasions.list(),
    repos.people.list(),
  ]);
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notificationsEnabled) return 0;

  const names = new Map(people.map((p) => [p.id, p.name]));
  const byId = new Map(occasions.map((o) => [o.id, o]));
  const now = Date.now();
  let count = 0;
  for (let i = 0; i < LOCAL_SCHEDULE_DAYS && count < 60; i++) {
    const day = addDays(todayISO(), i);
    for (const r of dueReminders(occasions, day)) {
      const o = byId.get(r.occasionId)!;
      const [y, m, d] = day.split('-').map(Number);
      const at = new Date(y, m - 1, d, settings.notifyHour, 0, 0);
      if (at.getTime() <= now) continue;
      const occasion = occasionName(t, o);
      const body =
        r.daysBefore === 0
          ? format(t.notifications.today, { occasion })
          : r.daysBefore === 1
            ? format(t.notifications.tomorrow, { occasion })
            : format(t.notifications.inDays, { occasion, days: r.daysBefore });
      await Notifications.scheduleNotificationAsync({
        content: { title: names.get(o.personId) ?? 'Gift Memory', body, data: { personId: o.personId } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
      });
      count++;
    }
  }
  return count;
}
