import type { Occasion, Recurrence } from '@/data/types';

import { addDays, daysBetween, lastDayOfMonth, makeISO, parts } from './dates';

/**
 * Bir günün, özel günün tekrar kuralına göre kutlama günü olup olmadığı.
 * Sunucudaki public.gm_is_occurrence SQL fonksiyonuyla birebir aynı kurallar:
 * - yearly: 29 Şubat, artık olmayan yıllarda 28 Şubat'ta
 * - monthly: kısa aylarda ayın son gününe kayar
 * - once: yalnızca tarihin kendisi
 * - asıl tarihten önceki günler hiçbir zaman sayılmaz
 */
export function isOccurrence(date: string, recurrence: Recurrence, target: string) {
  if (target < date) return false;
  const o = parts(date);
  const t = parts(target);
  switch (recurrence) {
    case 'once':
      return target === date;
    case 'yearly':
      return t.m === o.m && t.d === Math.min(o.d, lastDayOfMonth(t.y, t.m));
    case 'monthly':
      return t.d === Math.min(o.d, lastDayOfMonth(t.y, t.m));
    default:
      return false;
  }
}

/** Bugün veya sonrasındaki ilk kutlama günü (tek seferlik ve geçmişse null). */
export function nextOccurrence(date: string, recurrence: Recurrence, today: string): string | null {
  if (today <= date) return date;
  if (recurrence === 'once') return null;
  const t = parts(today);
  const o = parts(date);
  if (recurrence === 'yearly') {
    for (const y of [t.y, t.y + 1]) {
      const candidate = makeISO(y, o.m, Math.min(o.d, lastDayOfMonth(y, o.m)));
      if (candidate >= today) return candidate;
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const y = t.y + Math.floor((t.m - 1 + i) / 12);
      const m = ((t.m - 1 + i) % 12) + 1;
      const candidate = makeISO(y, m, Math.min(o.d, lastDayOfMonth(y, m)));
      if (candidate >= today) return candidate;
    }
  }
  return null;
}

export type UpcomingOccasion = { occasion: Occasion; date: string; daysLeft: number };

/** Önümüzdeki `windowDays` gün içindeki özel günler, yakından uzağa. */
export function upcomingOccasions(occasions: Occasion[], today: string, windowDays = 30): UpcomingOccasion[] {
  return occasions
    .map((occasion) => {
      const date = nextOccurrence(occasion.date, occasion.recurrence, today);
      return date ? { occasion, date, daysLeft: daysBetween(today, date) } : null;
    })
    .filter((u): u is UpcomingOccasion => !!u && u.daysLeft <= windowDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export type DueReminder = { occasionId: string; occurrenceDate: string; daysBefore: number };

/** Bugün gönderilmesi gereken hatırlatmalar (sunucudaki claim_due_reminders ile aynı kural). */
export function dueReminders(occasions: Occasion[], today: string): DueReminder[] {
  const due: DueReminder[] = [];
  for (const o of occasions) {
    for (const d of o.reminderDays) {
      const target = addDays(today, d);
      if (isOccurrence(o.date, o.recurrence, target)) {
        due.push({ occasionId: o.id, occurrenceDate: target, daysBefore: d });
      }
    }
  }
  return due;
}

export function reminderKey(r: DueReminder) {
  return `${r.occasionId}|${r.occurrenceDate}|${r.daysBefore}`;
}
