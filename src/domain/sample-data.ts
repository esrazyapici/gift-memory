import type { Currency, OccasionKind, Recurrence, Relationship } from '@/data/types';
import type { Language } from '@/i18n/translations';

import { addDays, makeISO, parts } from './dates';

/**
 * Uygulamayı tanımak için hazır örnek veri seti. Tarihler bugüne göre hesaplanır;
 * böylece yaklaşan özel günler, hediye önerileri ve bildirimler hemen görünür.
 */

export type SampleOccasion = {
  kind: OccasionKind;
  title: string | null;
  date: string;
  recurrence: Recurrence;
  description: string;
};

export type SampleGift = {
  title: string;
  givenOn: string;
  /** Kişinin özel günlerinden hangisi için verildi (dizin) */
  occasionIndex: number | null;
  price: number;
  rating: number;
  reaction: string;
};

export type SampleList = {
  title: string;
  budget: number;
  items: { title: string; price: number; url: string | null; purchased: boolean }[];
};

export type SamplePerson = {
  name: string;
  relationship: Relationship;
  interests: string[];
  notes: string;
  occasions: SampleOccasion[];
  memories: { body: string; happenedOn: string | null }[];
  ideas: { title: string; url: string | null }[];
  gifts: SampleGift[];
  lists: SampleList[];
};

export type SampleData = { currency: Currency; people: SamplePerson[] };

/** Bugünden `days` gün sonraki ay/günü, verilen yılda verir. Artık yıl seçilir ki 29 Şubat da geçerli olsun. */
function onDayIn(today: string, days: number, leapYear: number) {
  const { m, d } = parts(addDays(today, days));
  return makeISO(leapYear, m, d);
}

/** Bugünden `daysAgo` gün önce (geçmiş tarihli anı ve hediyeler için). */
const ago = (today: string, daysAgo: number) => addDays(today, -daysAgo);

/** Özel günün geçen yılki tarihi (geçen yıl verilen hediye için). */
function lastYear(today: string, days: number) {
  const { y, m, d } = parts(addDays(today, days));
  const lastDay = new Date(Date.UTC(y - 1, m, 0)).getUTCDate();
  return makeISO(y - 1, m, Math.min(d, lastDay));
}

export function buildSampleData(language: Language, today: string): SampleData {
  return language === 'tr' ? turkish(today) : english(today);
}

function turkish(today: string): SampleData {
  return {
    currency: 'TRY',
    people: [
      {
        name: 'Elif',
        relationship: 'partner',
        interests: ['coffee', 'travel', 'books', 'Seramik'],
        notes: 'Beden S, ayakkabı 38. Gümüş takıları altına tercih ediyor.',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 5, 1992), recurrence: 'yearly', description: '' },
          {
            kind: 'first_date',
            title: null,
            date: onDayIn(today, 24, 2016),
            recurrence: 'yearly',
            description: 'Moda sahilinde kahve içmiştik.',
          },
          {
            kind: 'met_anniversary',
            title: null,
            date: onDayIn(today, 140, 2016),
            recurrence: 'yearly',
            description: 'Bir arkadaşın doğum günü partisinde tanıştık.',
          },
        ],
        memories: [
          { body: 'Kapadokya gezisinde bir gün balona binmek istediğini söyledi.', happenedOn: ago(today, 210) },
          { body: 'Kadıköy’de gördüğü el yapımı seramik kupaya uzun uzun baktı.', happenedOn: ago(today, 40) },
          { body: 'Sabah kahvesini filtre kahve olarak, sütsüz içiyor.', happenedOn: null },
        ],
        ideas: [
          { title: 'El yapımı seramik kupa', url: null },
          { title: 'Kapadokya balon turu', url: null },
        ],
        gifts: [
          {
            title: 'Nitelikli kahve aboneliği',
            givenOn: lastYear(today, 5),
            occasionIndex: 0,
            price: 1200,
            rating: 5,
            reaction: 'Her sabah kullanıyor, en sevdiği hediyelerden biri oldu.',
          },
          {
            title: 'Polaroid fotoğraf makinesi',
            givenOn: lastYear(today, 24),
            occasionIndex: 1,
            price: 3500,
            rating: 4,
            reaction: 'Gezilerde yanına alıyor.',
          },
        ],
        lists: [
          {
            title: 'Elif’in doğum günü',
            budget: 3000,
            items: [
              { title: 'El yapımı seramik kupa', price: 650, url: null, purchased: true },
              { title: 'Seyahat günlüğü', price: 450, url: null, purchased: false },
              { title: 'Gümüş kolye', price: 1800, url: null, purchased: false },
            ],
          },
        ],
      },
      {
        name: 'Annem',
        relationship: 'family',
        interests: ['decor', 'gastronomy', 'skincare', 'Bahçecilik'],
        notes: 'Lavanta kokusunu çok seviyor. Parfüm almıyoruz, alerjisi var.',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 45, 1964), recurrence: 'yearly', description: '' },
          {
            kind: 'wedding_anniversary',
            title: null,
            date: onDayIn(today, 200, 1988),
            recurrence: 'yearly',
            description: 'Annem ve babamın evlilik yıl dönümü.',
          },
        ],
        memories: [
          { body: 'Balkona yeni saksılar ve bir zeytin ağacı istediğini söyledi.', happenedOn: ago(today, 90) },
        ],
        ideas: [{ title: 'Lavanta kokulu mum seti', url: null }],
        gifts: [
          {
            title: 'Bahçe aletleri seti',
            givenOn: lastYear(today, 45),
            occasionIndex: 0,
            price: 900,
            rating: 4,
            reaction: 'Hemen balkonda kullanmaya başladı.',
          },
        ],
        lists: [],
      },
      {
        name: 'Can',
        relationship: 'friend',
        interests: ['gaming', 'technology', 'music'],
        notes: '',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 75, 1992), recurrence: 'yearly', description: '' },
          {
            kind: 'graduation',
            title: null,
            date: addDays(today, 12),
            recurrence: 'once',
            description: 'Yüksek lisans mezuniyet töreni.',
          },
        ],
        memories: [{ body: 'Plak koleksiyonuna başladı; caz plakları arıyor.', happenedOn: ago(today, 25) }],
        ideas: [],
        gifts: [
          {
            title: 'Kablosuz kulaklık',
            givenOn: lastYear(today, 75),
            occasionIndex: 0,
            price: 2500,
            rating: 5,
            reaction: 'Çok beğendi.',
          },
        ],
        lists: [],
      },
    ],
  };
}

function english(today: string): SampleData {
  return {
    currency: 'USD',
    people: [
      {
        name: 'Emma',
        relationship: 'partner',
        interests: ['coffee', 'travel', 'books', 'Ceramics'],
        notes: 'Size S, shoe size 7. Prefers silver jewelry over gold.',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 5, 1992), recurrence: 'yearly', description: '' },
          {
            kind: 'first_date',
            title: null,
            date: onDayIn(today, 24, 2016),
            recurrence: 'yearly',
            description: 'Coffee by the seaside.',
          },
          {
            kind: 'met_anniversary',
            title: null,
            date: onDayIn(today, 140, 2016),
            recurrence: 'yearly',
            description: 'We met at a friend’s birthday party.',
          },
        ],
        memories: [
          { body: 'On our trip she said she would love a hot-air balloon ride one day.', happenedOn: ago(today, 210) },
          { body: 'She kept looking at a handmade ceramic mug at the market.', happenedOn: ago(today, 40) },
          { body: 'Takes her morning coffee black, filter brewed.', happenedOn: null },
        ],
        ideas: [
          { title: 'Handmade ceramic mug', url: null },
          { title: 'Hot-air balloon ride', url: null },
        ],
        gifts: [
          {
            title: 'Specialty coffee subscription',
            givenOn: lastYear(today, 5),
            occasionIndex: 0,
            price: 120,
            rating: 5,
            reaction: 'Uses it every morning — one of her favourites.',
          },
          {
            title: 'Instant camera',
            givenOn: lastYear(today, 24),
            occasionIndex: 1,
            price: 90,
            rating: 4,
            reaction: 'Takes it on every trip.',
          },
        ],
        lists: [
          {
            title: 'Emma’s birthday',
            budget: 250,
            items: [
              { title: 'Handmade ceramic mug', price: 35, url: null, purchased: true },
              { title: 'Travel journal', price: 25, url: null, purchased: false },
              { title: 'Silver necklace', price: 150, url: null, purchased: false },
            ],
          },
        ],
      },
      {
        name: 'Mom',
        relationship: 'family',
        interests: ['decor', 'gastronomy', 'skincare', 'Gardening'],
        notes: 'Loves lavender. No perfume — she is allergic.',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 45, 1964), recurrence: 'yearly', description: '' },
          {
            kind: 'wedding_anniversary',
            title: null,
            date: onDayIn(today, 200, 1988),
            recurrence: 'yearly',
            description: 'Mom and Dad’s wedding anniversary.',
          },
        ],
        memories: [{ body: 'Said she wants new planters and an olive tree for the balcony.', happenedOn: ago(today, 90) }],
        ideas: [{ title: 'Lavender candle set', url: null }],
        gifts: [
          {
            title: 'Garden tool set',
            givenOn: lastYear(today, 45),
            occasionIndex: 0,
            price: 60,
            rating: 4,
            reaction: 'Started using it on the balcony right away.',
          },
        ],
        lists: [],
      },
      {
        name: 'Alex',
        relationship: 'friend',
        interests: ['gaming', 'technology', 'music'],
        notes: '',
        occasions: [
          { kind: 'birthday', title: null, date: onDayIn(today, 75, 1992), recurrence: 'yearly', description: '' },
          {
            kind: 'graduation',
            title: null,
            date: addDays(today, 12),
            recurrence: 'once',
            description: 'Master’s graduation ceremony.',
          },
        ],
        memories: [{ body: 'Started a vinyl collection — looking for jazz records.', happenedOn: ago(today, 25) }],
        ideas: [],
        gifts: [
          {
            title: 'Wireless earbuds',
            givenOn: lastYear(today, 75),
            occasionIndex: 0,
            price: 150,
            rating: 5,
            reaction: 'Loved them.',
          },
        ],
        lists: [],
      },
    ],
  };
}
