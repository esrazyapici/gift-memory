import { describe, expect, it } from '@jest/globals';

import { budgetSummary, formatMoney, parsePrice, priceToInput } from '../money';
import { suggestGifts } from '../suggestions';

describe('parsePrice', () => {
  it('farklı yazımları kabul eder', () => {
    expect(parsePrice('450')).toBe(450);
    expect(parsePrice('1.250,50')).toBe(1250.5);
    expect(parsePrice('1,250.50')).toBe(1250.5);
    expect(parsePrice('99,9')).toBe(99.9);
    expect(parsePrice('12.5')).toBe(12.5);
    expect(parsePrice('1.250')).toBe(1250);
    expect(parsePrice('₺ 2.000')).toBe(2000);
    expect(parsePrice('300 TL')).toBe(300);
  });
  it('boş girişte null, geçersizde undefined', () => {
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('   ')).toBeNull();
    expect(parsePrice('abc')).toBeUndefined();
    expect(parsePrice('-5')).toBeUndefined();
    expect(parsePrice('1.2.3,4,5')).toBeUndefined();
  });
});

describe('formatMoney / priceToInput', () => {
  it('para birimini gösterir', () => {
    expect(formatMoney(1250, 'TRY', 'tr')).toMatch(/1\.250/);
    expect(formatMoney(19.99, 'USD', 'en')).toBe('$19.99');
  });
  it('düzenleme alanı için dile göre ondalık', () => {
    expect(priceToInput(1250.5, 'tr')).toBe('1250,50');
    expect(priceToInput(1250.5, 'en')).toBe('1250.50');
    expect(priceToInput(null, 'tr')).toBe('');
  });
});

describe('budgetSummary', () => {
  it('toplam, alınan ve kalan bütçeyi hesaplar', () => {
    const items = [
      { price: 450, isPurchased: true },
      { price: 800.5, isPurchased: false },
      { price: null, isPurchased: true },
    ];
    expect(budgetSummary(items, 1000)).toEqual({ total: 1250.5, purchased: 450, remaining: -250.5, overBudget: true });
    expect(budgetSummary(items, null).remaining).toBeNull();
  });
});

describe('suggestGifts givenTitles', () => {
  it('daha önce verilen hediyeyi önermez', () => {
    const s = suggestGifts({
      interests: ['coffee'],
      savedIdeas: [{ title: 'Seramik kupa' }],
      language: 'tr',
      givenTitles: ['  seramik KUPA '],
    });
    expect(s.some((x) => x.title.toLocaleLowerCase() === 'seramik kupa')).toBe(false);
    expect(s.length).toBeGreaterThan(0);
  });
  it('bir dilde verilen katalog hediyesini diğer dilde de önermez', () => {
    const tr = suggestGifts({ interests: ['coffee'], savedIdeas: [], language: 'tr', limit: 20 });
    const given = tr[0].title;
    const en = suggestGifts({ interests: ['coffee'], savedIdeas: [], language: 'en', limit: 20, givenTitles: [given] });
    const enAll = suggestGifts({ interests: ['coffee'], savedIdeas: [], language: 'en', limit: 20 });
    expect(en.length).toBe(enAll.length - 1);
  });
});
