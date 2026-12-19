/** Saat diliminden bağımsız ISO tarih (YYYY-MM-DD) yardımcıları. */

const DAY = 86_400_000;

export function toUTC(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromUTC(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Cihazın yerel takvimine göre bugünün tarihi. */
export function todayISO(now = new Date()) {
  return fromUTC(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(iso: string, days: number) {
  return fromUTC(toUTC(iso) + days * DAY);
}

export function daysBetween(fromIso: string, toIso: string) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / DAY);
}

export function lastDayOfMonth(year: number, month1: number) {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

export function makeISO(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
