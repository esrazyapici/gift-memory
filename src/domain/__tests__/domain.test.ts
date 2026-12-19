import { describe, expect, it } from '@jest/globals';

import type { Occasion } from '@/data/types';

import { addDays, daysBetween, todayISO } from '../dates';
import { addInterest, normalizeCustomInterest, toggleInterest } from '../interests';
import { dueReminders, isOccurrence, nextOccurrence, reminderKey, upcomingOccasions } from '../occasions';
import { suggestGifts } from '../suggestions';

const occ = (over: Partial<Occasion>): Occasion => ({
  id: 'o1',
  personId: 'p1',
  kind: 'birthday',
  title: null,
  date: '1960-12-27',
  description: '',
  recurrence: 'yearly',
  reminderDays: [7, 3, 1, 0],
  createdAt: '',
  updatedAt: '',
  ...over,
});

describe('dates', () => {
  it('gün ekler ve farkı hesaplar (ay/yıl geçişi)', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-20', '2027-01-01')).toBe(12);
    expect(todayISO(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20');
  });
});

// Sunucudaki gm_is_occurrence ile aynı vakalar (supabase/tests ile eşleşir)
describe('isOccurrence', () => {
  it.each([
    ['2000-02-29', 'yearly', '2027-02-28', true],
    ['2000-02-29', 'yearly', '2028-02-28', false],
    ['2000-02-29', 'yearly', '2028-02-29', true],
    ['2026-01-31', 'monthly', '2026-04-30', true],
    ['2026-01-31', 'monthly', '2026-05-30', false],
    ['2026-12-25', 'once', '2026-12-25', true],
    ['2026-12-25', 'once', '2027-12-25', false],
    ['2027-03-01', 'yearly', '2026-03-01', false],
  ] as const)('%s %s → %s = %s', (date, rec, target, expected) => {
    expect(isOccurrence(date, rec, target)).toBe(expected);
  });
});

describe('nextOccurrence', () => {
  it('yıllık: bu yıl geçtiyse gelecek yıl', () => {
    expect(nextOccurrence('1990-03-05', 'yearly', '2026-12-20')).toBe('2027-03-05');
    expect(nextOccurrence('1990-12-27', 'yearly', '2026-12-20')).toBe('2026-12-27');
  });
  it('aylık: ay sonuna kayar', () => {
    expect(nextOccurrence('2026-01-31', 'monthly', '2027-02-01')).toBe('2027-02-28');
  });
  it('tek seferlik: geçmişse null, gelecekteyse tarihin kendisi', () => {
    expect(nextOccurrence('2026-01-01', 'once', '2026-12-20')).toBeNull();
    expect(nextOccurrence('2027-06-01', 'yearly', '2026-12-20')).toBe('2027-06-01');
  });
});

describe('dueReminders', () => {
  it('7/3/1/0 gün kala hatırlatma üretir, diğer günlerde üretmez', () => {
    const o = occ({});
    expect(dueReminders([o], '2026-12-20')).toEqual([{ occasionId: 'o1', occurrenceDate: '2026-12-27', daysBefore: 7 }]);
    expect(dueReminders([o], '2026-12-24')[0].daysBefore).toBe(3);
    expect(dueReminders([o], '2026-12-26')[0].daysBefore).toBe(1);
    expect(dueReminders([o], '2026-12-27')[0].daysBefore).toBe(0);
    expect(dueReminders([o], '2026-12-22')).toEqual([]);
  });
  it('kapalı hatırlatmaları atlar ve tekil anahtar üretir', () => {
    const o = occ({ reminderDays: [1] });
    expect(dueReminders([o], '2026-12-20')).toEqual([]);
    const [r] = dueReminders([o], '2026-12-26');
    expect(reminderKey(r)).toBe('o1|2026-12-27|1');
  });
});

describe('upcomingOccasions', () => {
  it('pencere içindekileri yakından uzağa sıralar', () => {
    const list = upcomingOccasions(
      [occ({ id: 'a', date: '2020-01-10' }), occ({ id: 'b' }), occ({ id: 'c', date: '2020-06-01' })],
      '2026-12-20',
      30,
    );
    expect(list.map((u) => [u.occasion.id, u.daysLeft])).toEqual([
      ['b', 7],
      ['a', 21],
    ]);
  });
});

describe('interests', () => {
  it('büyük/küçük harf tekrarını engeller ve aç/kapa yapar', () => {
    expect(addInterest(['Kahve'], 'kahve')).toEqual(['Kahve']);
    expect(toggleInterest(['music'], 'music')).toEqual([]);
    expect(toggleInterest([], 'music')).toEqual(['music']);
    expect(normalizeCustomInterest('  el   yapımı  ')).toBe('el yapımı');
    expect(normalizeCustomInterest('   ')).toBeNull();
  });
});

describe('suggestGifts', () => {
  it('önce kayıtlı fikirler, sonra ilgi alanları sırayla, sonra özel gün türü', () => {
    const s = suggestGifts({
      interests: ['coffee', 'music', 'Seramik'],
      savedIdeas: [{ title: 'Kahve makinesi' }],
      occasionKind: 'birthday',
      language: 'tr',
      limit: 6,
    });
    expect(s[0]).toEqual({ title: 'Kahve makinesi', source: 'saved' });
    expect(s.slice(1, 4).map((x) => x.interest)).toEqual(['coffee', 'music', 'Seramik']);
    expect(s[3].title).toContain('Seramik');
    expect(s).toHaveLength(6);
  });
  it('ilgi alanı yoksa özel gün türüne göre önerir ve İngilizce çalışır', () => {
    const s = suggestGifts({ interests: [], savedIdeas: [], occasionKind: 'graduation', language: 'en' });
    expect(s.map((x) => x.source)).toEqual(['occasion', 'occasion']);
    expect(s[0].title).toBe('Quality fountain pen');
  });
  it('tekrarları atar', () => {
    const s = suggestGifts({ interests: ['coffee'], savedIdeas: [{ title: 'kişiye özel kupa' }], language: 'tr' });
    expect(s.filter((x) => x.title.toLocaleLowerCase() === 'kişiye özel kupa')).toHaveLength(1);
  });
});
