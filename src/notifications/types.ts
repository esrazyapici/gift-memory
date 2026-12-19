import type { Repositories } from '@/data/repositories';
import type { Session } from '@/data/types';
import type { Translation } from '@/i18n/translations';

/**
 * Cihaz bildirimi durumu:
 * - enabled: bu cihaz bildirim alacak şekilde kayıtlı
 * - available: izin istenebilir
 * - denied: kullanıcı izni reddetti
 * - unsupported: platform/tarayıcı desteklemiyor
 * - needs-server: Supabase bağlı değil (demo; web'de uygulama kapalıyken bildirim yok)
 * - needs-build: iOS/Android push için EAS projectId / geliştirme derlemesi yok
 * - needs-vapid: web push için VAPID genel anahtarı yapılandırılmadı
 */
export type DeviceStatus =
  | 'enabled'
  | 'available'
  | 'denied'
  | 'unsupported'
  | 'needs-server'
  | 'needs-build'
  | 'needs-vapid';

export type DeviceContext = {
  session: Session;
  repos: Pick<Repositories, 'people' | 'occasions' | 'notifications'>;
  t: Translation;
};

export type EnableResult = { status: DeviceStatus; scheduled?: number };
