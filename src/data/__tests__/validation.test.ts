import { describe, expect, it } from '@jest/globals';

import {
  formatDisplayDate,
  isStrongPassword,
  isValidEmail,
  parseDisplayDate,
  parseInterests,
} from '../validation';

describe('isValidEmail', () => {
  it('geçerli adresleri kabul eder', () => {
    expect(isValidEmail('elif@example.com')).toBe(true);
    expect(isValidEmail('  a.b+c@domain.co.uk ')).toBe(true);
  });
  it('geçersiz adresleri reddeder', () => {
    for (const v of ['', 'elif', 'elif@', '@x.com', 'a@b', 'a b@c.com']) {
      expect(isValidEmail(v)).toBe(false);
    }
  });
});

describe('isStrongPassword', () => {
  it('8+ karakter, harf ve rakam ister', () => {
    expect(isStrongPassword('abcdefg1')).toBe(true);
    expect(isStrongPassword('şifreğü9')).toBe(true);
    expect(isStrongPassword('abc1')).toBe(false);
    expect(isStrongPassword('abcdefgh')).toBe(false);
    expect(isStrongPassword('12345678')).toBe(false);
  });
});

describe('parseDisplayDate', () => {
  it('boş girişte null döner', () => {
    expect(parseDisplayDate('  ')).toBeNull();
  });
  it('GG.AA.YYYY biçimini ISO yapar', () => {
    expect(parseDisplayDate('5.3.1990')).toBe('1990-03-05');
    expect(parseDisplayDate('29/02/2000')).toBe('2000-02-29');
  });
  it('geçersiz veya gelecekteki tarihleri reddeder', () => {
    expect(parseDisplayDate('31.02.1990')).toBeUndefined();
    expect(parseDisplayDate('29.02.2001')).toBeUndefined();
    expect(parseDisplayDate('1990-03-05')).toBeUndefined();
    expect(parseDisplayDate('01.01.3000')).toBeUndefined();
  });
  it('bugünü yerel takvime göre kabul eder, yarını reddeder', () => {
    // Yerel saatle 20 Aralık 00:30 (UTC'den ileri saat dilimlerinde UTC'de hâlâ 19 Aralık olabilir)
    const now = new Date(2026, 11, 20, 0, 30);
    expect(parseDisplayDate('20.12.2026', { now })).toBe('2026-12-20');
    expect(parseDisplayDate('21.12.2026', { now })).toBeUndefined();
  });
  it('allowFuture ile gelecekteki tarihleri kabul eder', () => {
    expect(parseDisplayDate('01.06.2030', { allowFuture: true })).toBe('2030-06-01');
    expect(parseDisplayDate('01.01.3000', { allowFuture: true })).toBeUndefined();
  });
  it('formatDisplayDate ile tersine çevrilir', () => {
    expect(formatDisplayDate('1990-03-05')).toBe('05.03.1990');
    expect(formatDisplayDate(null)).toBe('');
  });
});

describe('parseInterests', () => {
  it('virgülle ayırır, kırpar ve tekrarları atar', () => {
    expect(parseInterests(' kahve, caz ,, kahve,seramik ')).toEqual(['kahve', 'caz', 'seramik']);
  });
});
