/** Saf doğrulama fonksiyonları — UI'dan bağımsız, test edilebilir. */

import { todayISO } from '@/domain/dates';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string) {
  return EMAIL_RE.test(email.trim());
}

/** En az 8 karakter, en az bir harf ve bir rakam. */
export function isStrongPassword(password: string) {
  return password.length >= 8 && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(password) && /\d/.test(password);
}

/**
 * Kullanıcının yazdığı "GG.AA.YYYY" tarihini ISO "YYYY-MM-DD" biçimine çevirir.
 * Boş girişte null, geçersiz girişte undefined döner.
 */
export function parseDisplayDate(
  input: string,
  { allowFuture = false, now = new Date() }: { allowFuture?: boolean; now?: Date } = {},
): string | null | undefined {
  const value = input.trim();
  if (!value) return null;
  const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value);
  if (!match) return undefined;
  const [, d, m, y] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const valid =
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d && y >= 1900;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  // "Gelecek" kullanıcının yerel takvim gününe göre belirlenir (UTC'ye göre değil)
  if (!valid || y > 2200 || (!allowFuture && iso > todayISO(now))) return undefined;
  return iso;
}

export function formatDisplayDate(iso: string | null) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function parseInterests(input: string) {
  return Array.from(
    new Set(
      input
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.slice(0, 40)),
    ),
  ).slice(0, 20);
}
