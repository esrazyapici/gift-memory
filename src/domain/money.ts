import type { Currency } from '@/data/types';

/**
 * Kullanıcının yazdığı tutarı sayıya çevirir. "1.250,50", "1,250.50", "1250.5", "₺ 450" kabul edilir.
 * Boş girişte null, geçersiz veya negatif girişte undefined döner.
 */
export function parsePrice(input: string): number | null | undefined {
  const raw = input.replace(/[\s₺$€£]/g, '').replace(/(TRY|USD|EUR|GBP|TL)$/i, '');
  if (!raw) return null;
  if (!/^\d[\d.,]*$/.test(raw)) return undefined;

  const lastComma = raw.lastIndexOf(',');
  const lastDot = raw.lastIndexOf('.');
  let normalized: string;
  if (lastComma >= 0 && lastDot >= 0) {
    // İkisi de varsa sondaki ayırıcı ondalıktır
    const decimal = lastComma > lastDot ? ',' : '.';
    const thousands = decimal === ',' ? '.' : ',';
    normalized = raw.split(thousands).join('').replace(decimal, '.');
  } else {
    const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : null;
    if (!sep) normalized = raw;
    else {
      const parts = raw.split(sep);
      // Tek ayırıcı ve ardından 1–2 hane: ondalık; aksi halde binlik ayırıcı
      normalized =
        parts.length === 2 && parts[1].length <= 2 ? `${parts[0]}.${parts[1]}` : parts.every((p, i) => i === 0 || p.length === 3) ? parts.join('') : '';
    }
  }
  const value = Number(normalized);
  if (!normalized || !Number.isFinite(value) || value < 0 || value > 9_999_999_999) return undefined;
  return Math.round(value * 100) / 100;
}

export function formatMoney(amount: number, currency: string, language: string) {
  try {
    return new Intl.NumberFormat(language === 'tr' ? 'tr-TR' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** Tutarı düzenleme alanında göstermek için (ör. 1250.5 → "1250,50" Türkçede). */
export function priceToInput(amount: number | null, language: string) {
  if (amount === null) return '';
  const text = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return language === 'tr' ? text.replace('.', ',') : text;
}

export function defaultCurrency(language: string): Currency {
  return language === 'tr' ? 'TRY' : 'USD';
}

export type BudgetSummary = { total: number; purchased: number; remaining: number | null; overBudget: boolean };

export function budgetSummary(items: { price: number | null; isPurchased: boolean }[], budget: number | null): BudgetSummary {
  const total = items.reduce((sum, i) => sum + (i.price ?? 0), 0);
  const purchased = items.filter((i) => i.isPurchased).reduce((sum, i) => sum + (i.price ?? 0), 0);
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    total: round(total),
    purchased: round(purchased),
    remaining: budget === null ? null : round(budget - total),
    overBudget: budget !== null && total > budget,
  };
}
