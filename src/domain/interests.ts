/** Hazır ilgi alanı kategorileri. Veritabanında bu anahtarlar saklanır; görünen ad dile göre çevrilir. */
export const INTEREST_KEYS = [
  'fashion',
  'technology',
  'cosmetics',
  'skincare',
  'sports',
  'books',
  'music',
  'cinema',
  'travel',
  'gastronomy',
  'jewelry',
  'decor',
  'gaming',
  'art',
  'coffee',
  'pets',
  'automotive',
] as const;

export type InterestKey = (typeof INTEREST_KEYS)[number];

export function isPresetInterest(value: string): value is InterestKey {
  return (INTEREST_KEYS as readonly string[]).includes(value);
}

export const MAX_INTERESTS = 30;
export const MAX_INTEREST_LENGTH = 40;

/** Kullanıcı tanımlı ilgi alanını temizler; geçersizse null. */
export function normalizeCustomInterest(input: string): string | null {
  const value = input.trim().replace(/\s+/g, ' ').slice(0, MAX_INTEREST_LENGTH);
  return value || null;
}

/** Listeye ekler; büyük/küçük harf farkıyla tekrarı ve sınırı aşmayı engeller. */
export function addInterest(list: string[], value: string): string[] {
  const lower = value.toLocaleLowerCase();
  if (list.some((v) => v.toLocaleLowerCase() === lower) || list.length >= MAX_INTERESTS) return list;
  return [...list, value];
}

export function toggleInterest(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : addInterest(list, value);
}
