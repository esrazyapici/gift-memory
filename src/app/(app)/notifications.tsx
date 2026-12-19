import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { notificationText, reminderLabel } from '@/components/gm/labels';
import {
  BackLink,
  Button,
  Card,
  ChipGroup,
  FormError,
  Loading,
  MultiChipGroup,
  MutedText,
  Notice,
  Screen,
  SectionHeader,
  Title,
} from '@/components/gm/ui';
import { Brand } from '@/constants/theme';
import type { NotificationSettings } from '@/data/repositories';
import { REMINDER_DAY_OPTIONS, type AppNotification } from '@/data/types';
import { formatDisplayDate } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';
import { enableDeviceNotifications, getDeviceStatus } from '@/notifications/device';
import type { DeviceStatus } from '@/notifications/types';
import { useAuthedSession } from '@/providers/session-provider';

const HOURS = [8, 9, 10, 12, 18, 20];

export default function NotificationsScreen() {
  const { t } = useLanguage();
  const authed = useAuthedSession();
  const { session, notifications } = authed;
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [device, setDevice] = useState<DeviceStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const repos = { people: authed.people, occasions: authed.occasions, giftIdeas: authed.giftIdeas, notifications };

  const load = useCallback(async () => {
    try {
      await notifications.sync();
      const [list, s] = await Promise.all([notifications.list(), notifications.getSettings()]);
      setItems(list);
      setSettings(s);
    } catch {
      setError(t.common.genericError);
    }
    getDeviceStatus({ session, repos, t })
      .then(setDevice)
      .catch(() => setDevice('unsupported'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, session, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const saveSettings = async (next: NotificationSettings) => {
    setSettings(next);
    setMessage(null);
    try {
      await notifications.updateSettings(next);
      setMessage(t.notifications.saved);
    } catch {
      setError(t.common.genericError);
    }
  };

  const enableDevice = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await enableDeviceNotifications({ session, repos, t });
      setDevice(result.status);
      if (result.scheduled !== undefined) {
        setMessage(format(t.notifications.deviceScheduled, { count: result.scheduled }));
      }
    } catch {
      setError(t.common.genericError);
    } finally {
      setBusy(false);
    }
  };

  const open = async (n: AppNotification) => {
    if (!n.readAt) await notifications.markRead(n.id).catch(() => {});
    router.push({ pathname: '/people/[id]', params: { id: n.personId } });
  };

  const deviceText: Record<DeviceStatus, string | null> = {
    enabled: t.notifications.deviceEnabled,
    available: null,
    denied: t.notifications.deviceDenied,
    unsupported: t.notifications.deviceUnsupported,
    'needs-server': t.notifications.deviceNeedsServer,
    'needs-build': t.notifications.deviceNeedsBuild,
    'needs-vapid': t.notifications.deviceNeedsVapid,
  };

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      <Title>{t.notifications.title}</Title>
      <FormError message={error} />
      {message ? <Notice message={message} /> : null}

      {items === null || settings === null ? (
        <Loading />
      ) : (
        <>
          {items.some((n) => !n.readAt) ? (
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                await notifications.markAllRead();
                load();
              }}>
              <Text style={styles.link}>{t.notifications.markAllRead}</Text>
            </Pressable>
          ) : null}

          {items.length === 0 ? (
            <MutedText>{t.notifications.empty}</MutedText>
          ) : (
            <View style={styles.list}>
              {items.map((n) => (
                <Pressable
                  key={n.id}
                  accessibilityRole="button"
                  onPress={() => open(n)}
                  style={({ pressed }) => [styles.item, !n.readAt && styles.unread, pressed && styles.pressed]}>
                  {!n.readAt ? <View style={styles.dot} /> : null}
                  <View style={styles.flex}>
                    <Text style={styles.person}>{n.personName}</Text>
                    <Text style={styles.body}>{notificationText(t, n)}</Text>
                    <Text style={styles.date}>{formatDisplayDate(n.occurrenceDate)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <SectionHeader title={t.notifications.settings} />
          <Card>
            <ChipGroup
              label={t.notifications.enabled}
              value={settings.notificationsEnabled ? 'on' : 'off'}
              onChange={(v) => saveSettings({ ...settings, notificationsEnabled: v === 'on' })}
              options={[
                { value: 'on', label: t.notifications.enabledOn },
                { value: 'off', label: t.notifications.enabledOff },
              ]}
            />
            <MultiChipGroup
              label={t.notifications.defaultReminders}
              value={settings.defaultReminderDays}
              onChange={(v) => saveSettings({ ...settings, defaultReminderDays: [...v].sort((a, b) => b - a) })}
              options={REMINDER_DAY_OPTIONS.map((d) => ({ value: d as number, label: reminderLabel(t, d) }))}
            />
            <ChipGroup
              label={t.notifications.notifyHour}
              value={String(settings.notifyHour)}
              onChange={(v) => saveSettings({ ...settings, notifyHour: Number(v) })}
              options={HOURS.map((h) => ({ value: String(h), label: `${String(h).padStart(2, '0')}:00` }))}
            />
          </Card>

          <SectionHeader title={t.notifications.device} />
          <Card>
            {device && deviceText[device] ? <MutedText>{deviceText[device]}</MutedText> : null}
            {device === 'available' || (device === 'enabled' && session.mode === 'demo') ? (
              <Button label={t.notifications.deviceEnable} variant="secondary" onPress={enableDevice} loading={busy} />
            ) : null}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  link: { color: Brand.gold, fontWeight: '600', fontSize: 14, alignSelf: 'flex-end' },
  list: { gap: 10 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  unread: { borderColor: Brand.champagne },
  pressed: { opacity: 0.85 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.gold },
  person: { fontSize: 16, fontWeight: '600', color: Brand.ink },
  body: { fontSize: 14, color: Brand.ink, marginTop: 2 },
  date: { fontSize: 12, color: Brand.inkSoft, marginTop: 2 },
});
