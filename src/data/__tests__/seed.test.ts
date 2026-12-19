import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { daysBetween } from '@/domain/dates';
import { isPresetInterest } from '@/domain/interests';
import { nextOccurrence } from '@/domain/occasions';
import { buildSampleData } from '@/domain/sample-data';

import { createRepositories } from '../repositories';
import { loadSampleData } from '../seed';

jest.mock('@/lib/storage-install', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));

// Bellek içi localStorage (demo deposu bunu kullanır)
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isValidISO = (iso: string) => {
  if (!ISO.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

// Artık yıl, ay sonu ve yıl dönümü sınırlarını da kapsayan "bugün" değerleri
const TODAYS = ['2026-12-20', '2027-02-24', '2028-02-24', '2026-12-31', '2027-01-31', '2026-06-15'];

describe('buildSampleData', () => {
  for (const language of ['tr', 'en'] as const) {
    for (const today of TODAYS) {
      it(`${language} / ${today}: geçerli ve tutarlı`, () => {
        const data = buildSampleData(language, today);
        expect(data.people.length).toBe(3);
        for (const p of data.people) {
          expect(p.interests.length).toBeLessThanOrEqual(30);
          expect(p.occasions.length).toBeGreaterThan(0);
          for (const o of p.occasions) {
            expect(isValidISO(o.date)).toBe(true);
            if (o.kind === 'custom') expect(o.title).toBeTruthy();
            // Her özel günün bir sonraki tekrarı var
            expect(nextOccurrence(o.date, o.recurrence, today)).not.toBeNull();
          }
          for (const m of p.memories) if (m.happenedOn) expect(m.happenedOn <= today).toBe(true);
          for (const g of p.gifts) {
            expect(isValidISO(g.givenOn)).toBe(true);
            expect(g.givenOn < today).toBe(true);
            expect(g.rating).toBeGreaterThanOrEqual(1);
            expect(g.rating).toBeLessThanOrEqual(5);
            if (g.occasionIndex !== null) expect(p.occasions[g.occasionIndex]).toBeDefined();
          }
        }
        // İlk kişinin doğum günü 5 gün sonra: ana sayfada öneriyle birlikte görünür
        const birthday = data.people[0].occasions[0];
        expect(daysBetween(today, nextOccurrence(birthday.date, birthday.recurrence, today)!)).toBe(5);
      });
    }
  }

  it('hazır ilgi alanı anahtarlarını ve özel ilgi alanlarını birlikte kullanır', () => {
    const interests = buildSampleData('tr', '2026-12-20').people.flatMap((p) => p.interests);
    expect(interests.some(isPresetInterest)).toBe(true);
    expect(interests.some((i) => !isPresetInterest(i))).toBe(true);
  });
});

describe('loadSampleData (demo deposu)', () => {
  beforeEach(() => store.clear());

  it('tüm kayıtları ilişkileriyle birlikte oluşturur', async () => {
    const repos = createRepositories({ mode: 'demo', user: { id: 'u1', email: 'a@b.c', displayName: 'A' } });

    expect(await loadSampleData(repos, 'tr', '2026-12-20')).toBe(3);

    const people = await repos.people.list();
    expect(people.map((p) => p.name).sort()).toEqual(['Annem', 'Can', 'Elif']);
    const elif = people.find((p) => p.name === 'Elif')!;
    const occasions = await repos.occasions.listForPerson(elif.id);
    expect(occasions).toHaveLength(3);
    expect(occasions.every((o) => o.reminderDays.join() === '7,3,1,0')).toBe(true);

    const gifts = await repos.gifts.listForPerson(elif.id);
    expect(gifts).toHaveLength(2);
    expect(gifts.every((g) => g.currency === 'TRY' && occasions.some((o) => o.id === g.occasionId))).toBe(true);

    expect(await repos.memories.listForPerson(elif.id)).toHaveLength(3);
    expect(await repos.giftIdeas.listForPerson(elif.id)).toHaveLength(2);

    const [list] = await repos.giftLists.listForPerson(elif.id);
    const items = await repos.giftLists.items(list.id);
    expect(items).toHaveLength(3);
    expect(items.filter((i) => i.isPurchased).map((i) => i.title)).toEqual(['El yapımı seramik kupa']);
  });
});
