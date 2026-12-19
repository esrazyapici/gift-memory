import type { AppNotification, Occasion } from '@/data/types';
import { isPresetInterest } from '@/domain/interests';
import { format, type Translation } from '@/i18n/translations';

export function occasionName(t: Translation, o: Pick<Occasion, 'kind' | 'title'>) {
  return o.title?.trim() || t.occasions.kinds[o.kind];
}

export function interestLabel(t: Translation, value: string) {
  return isPresetInterest(value) ? t.interests[value] : value;
}

export function countdownLabel(t: Translation, daysLeft: number) {
  if (daysLeft === 0) return t.occasions.today;
  if (daysLeft === 1) return t.occasions.tomorrow;
  return format(t.occasions.inDays, { days: daysLeft });
}

export function reminderLabel(t: Translation, days: number) {
  if (days === 0) return t.occasions.reminderOnTheDay;
  if (days === 1) return t.occasions.reminderOneDayBefore;
  return format(t.occasions.reminderDaysBefore, { days });
}

export function notificationText(t: Translation, n: Pick<AppNotification, 'occasionKind' | 'occasionTitle' | 'daysBefore'>) {
  const occasion = occasionName(t, { kind: n.occasionKind, title: n.occasionTitle });
  if (n.daysBefore === 0) return format(t.notifications.today, { occasion });
  if (n.daysBefore === 1) return format(t.notifications.tomorrow, { occasion });
  return format(t.notifications.inDays, { occasion, days: n.daysBefore });
}
