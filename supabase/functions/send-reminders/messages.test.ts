import { describe, expect, it } from '@jest/globals';

import { buildMessage, chunk, type DueRow } from './messages';

const row = (over: Partial<DueRow>): DueRow => ({
  notification_id: 'n1',
  user_id: 'u1',
  language: 'tr',
  person_id: 'p1',
  person_name: 'Annem',
  occasion_id: 'o1',
  occasion_kind: 'birthday',
  occasion_title: null,
  occurrence_date: '2026-12-27',
  days_before: 7,
  ...over,
});

describe('buildMessage', () => {
  it('Türkçe ve İngilizce metin üretir', () => {
    expect(buildMessage(row({})).body).toBe('Doğum günü: 7 gün kaldı. Hediye önerilerine göz atın.');
    expect(buildMessage(row({ language: 'en', days_before: 1 })).body).toBe('Birthday: tomorrow. Is your gift ready?');
    expect(buildMessage(row({ days_before: 0, occasion_title: 'Emeklilik' })).body).toBe(
      'Emeklilik: bugün! Hediye önerilerine göz atın.',
    );
  });
  it('kişi adını başlık, tekil etiket ve kişi sayfası bağlantısı üretir', () => {
    const m = buildMessage(row({}));
    expect(m.title).toBe('Annem');
    expect(m.tag).toBe('o1:2026-12-27:7');
    expect(m.url).toBe('/people/p1');
  });
});

describe('chunk', () => {
  it('100lük gruplara böler', () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i), 100).map((c) => c.length)).toEqual([100, 100, 50]);
  });
});
