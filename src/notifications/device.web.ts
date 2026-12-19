// Web cihaz bildirimleri: Service Worker + Web Push (VAPID).
// Abonelik Supabase'e kaydedilir; sunucu zamanlayıcısı uygulama kapalıyken de push gönderir.
import Constants from 'expo-constants';

import { supabase } from '@/lib/supabase';

import type { DeviceContext, DeviceStatus, EnableResult } from './types';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;

// Site bir alt yolda yayınlanabilir (ör. GitHub Pages: /gift-memory); SW yolu ona göre kurulur.
const BASE = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
const SW_SCOPE = `${BASE}/`;

export function configureNotifications() {}

function supported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function getDeviceStatus({ session }: DeviceContext): Promise<DeviceStatus> {
  if (!supported()) return 'unsupported';
  // Demo modunda sunucu yok: izin durumundan bağımsız olarak bunu söyle
  if (session.mode !== 'supabase') return 'needs-server';
  if (Notification.permission === 'denied') return 'denied';
  if (!VAPID_PUBLIC_KEY) return 'needs-vapid';
  const registration = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && Notification.permission === 'granted' ? 'enabled' : 'available';
}

export async function enableDeviceNotifications(ctx: DeviceContext): Promise<EnableResult> {
  const status = await getDeviceStatus(ctx);
  if (status !== 'available' && status !== 'enabled') return { status };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { status: 'denied' };

  const registration = await navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: SW_SCOPE });
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY!),
    }));
  const json = subscription.toJSON();
  const { error } = await supabase!.rpc('register_web_push', {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
  });
  if (error) throw error;
  return { status: 'enabled' };
}

/** Web'de yerel planlama yok: uygulama kapalıyken bildirimi sunucu gönderir. */
export async function syncLocalSchedule(): Promise<number> {
  return 0;
}
