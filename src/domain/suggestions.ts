import type { GiftIdea, OccasionKind } from '@/data/types';
import type { Language } from '@/i18n/translations';

import { isPresetInterest, type InterestKey } from './interests';

/**
 * Kural tabanlı hediye önerileri.
 * Önce kişi için kaydedilmiş hediye fikirleri, ardından ilgi alanlarına göre katalog önerileri
 * (ilgi alanları arasında sırayla), en son özel gün türüne uygun genel öneriler gelir.
 * Yapay zekâ destekli öneriler Aşama 4'te bu fonksiyonun yerine/yanına eklenecek.
 */

type Text = Record<Language, string>;

const CATALOG: Record<InterestKey, Text[]> = {
  fashion: [
    { tr: 'Kaşmir atkı', en: 'Cashmere scarf' },
    { tr: 'Deri kartlık', en: 'Leather card holder' },
    { tr: 'Sevdiği markadan hediye kartı', en: 'Gift card from a favourite brand' },
    { tr: 'İpek eşarp', en: 'Silk scarf' },
  ],
  technology: [
    { tr: 'Kablosuz kulaklık', en: 'Wireless earbuds' },
    { tr: 'Akıllı ev aksesuarı', en: 'Smart home accessory' },
    { tr: 'Taşınabilir şarj cihazı', en: 'Portable power bank' },
    { tr: 'Mekanik klavye', en: 'Mechanical keyboard' },
  ],
  cosmetics: [
    { tr: 'Lüks ruj seti', en: 'Luxury lipstick set' },
    { tr: 'Niş parfüm deneme seti', en: 'Niche perfume discovery set' },
    { tr: 'Makyaj fırçası seti', en: 'Makeup brush set' },
  ],
  skincare: [
    { tr: 'Cilt bakım rutini seti', en: 'Skincare routine set' },
    { tr: 'İpek yastık kılıfı', en: 'Silk pillowcase' },
    { tr: 'Spa ve bakım günü', en: 'Spa and facial day' },
  ],
  sports: [
    { tr: 'Akıllı saat veya fitness bilekliği', en: 'Smartwatch or fitness tracker' },
    { tr: 'Premium yoga matı', en: 'Premium yoga mat' },
    { tr: 'Sevdiği takımın forması', en: "Their team's jersey" },
  ],
  books: [
    { tr: 'Sevdiği yazarın özel baskısı', en: "Special edition by a favourite author" },
    { tr: 'E-kitap okuyucu', en: 'E-reader' },
    { tr: 'Kişiye özel ex libris damgası', en: 'Personalised ex libris stamp' },
  ],
  music: [
    { tr: 'Konser bileti', en: 'Concert tickets' },
    { tr: 'Plak ve pikap', en: 'Vinyl record or turntable' },
    { tr: 'Yüksek kaliteli hoparlör', en: 'High-quality speaker' },
  ],
  cinema: [
    { tr: 'Ev sineması projektörü', en: 'Home cinema projector' },
    { tr: 'Klasik film afişi (çerçeveli)', en: 'Framed classic film poster' },
    { tr: 'Film festivali bileti', en: 'Film festival pass' },
  ],
  travel: [
    { tr: 'Şık seyahat çantası', en: 'Elegant travel bag' },
    { tr: 'Hafta sonu kaçamağı', en: 'Weekend getaway' },
    { tr: 'Kazıma dünya haritası', en: 'Scratch-off world map' },
  ],
  gastronomy: [
    { tr: 'Şef masası veya tadım menüsü', en: "Chef's table or tasting menu" },
    { tr: 'Yemek atölyesi', en: 'Cooking class' },
    { tr: 'Gurme zeytinyağı ve baharat seti', en: 'Gourmet olive oil and spice set' },
  ],
  jewelry: [
    { tr: 'İnce zincir kolye', en: 'Delicate chain necklace' },
    { tr: 'Kişiye özel harfli bileklik', en: 'Personalised initial bracelet' },
    { tr: 'Mücevher kutusu', en: 'Jewellery box' },
  ],
  decor: [
    { tr: 'El yapımı seramik vazo', en: 'Handmade ceramic vase' },
    { tr: 'Doğal kokulu mum', en: 'Natural scented candle' },
    { tr: 'Tasarım masa lambası', en: 'Designer table lamp' },
  ],
  gaming: [
    { tr: 'Yeni çıkan oyun', en: 'Newly released game' },
    { tr: 'Oyun kumandası', en: 'Game controller' },
    { tr: 'Kutu oyunu', en: 'Board game' },
  ],
  art: [
    { tr: 'Müze yıllık kartı', en: 'Annual museum membership' },
    { tr: 'Profesyonel boya seti', en: 'Professional paint set' },
    { tr: 'Atölye dersi', en: 'Art workshop' },
  ],
  coffee: [
    { tr: 'Nitelikli kahve aboneliği', en: 'Specialty coffee subscription' },
    { tr: 'El değirmeni ve V60 seti', en: 'Hand grinder and V60 set' },
    { tr: 'Kişiye özel kupa', en: 'Personalised mug' },
  ],
  pets: [
    { tr: 'Evcil hayvanının portresi', en: 'Portrait of their pet' },
    { tr: 'Tasarım mama kabı', en: 'Designer pet bowl' },
    { tr: 'Evcil hayvan ve sahibi için uyumlu aksesuar', en: 'Matching pet and owner accessory' },
  ],
  automotive: [
    { tr: 'Araç bakım seti', en: 'Car detailing kit' },
    { tr: 'Pist sürüş deneyimi', en: 'Track driving experience' },
    { tr: 'Deri anahtarlık', en: 'Leather key fob' },
  ],
};

const BY_KIND: Record<OccasionKind, Text[]> = {
  birthday: [
    { tr: 'Doğum günü deneyim hediyesi', en: 'Birthday experience gift' },
    { tr: 'Kişiye özel fotoğraf albümü', en: 'Personalised photo album' },
  ],
  met_anniversary: [
    { tr: 'Tanıştığınız yere dönüş', en: 'A visit to where you met' },
    { tr: 'Anı kutusu', en: 'Memory box' },
  ],
  wedding_anniversary: [
    { tr: 'Romantik akşam yemeği', en: 'Romantic dinner' },
    { tr: 'Evlilik yılına özel hediye', en: 'Anniversary-year traditional gift' },
  ],
  graduation: [
    { tr: 'Kaliteli dolma kalem', en: 'Quality fountain pen' },
    { tr: 'Çerçeveli diploma kutusu', en: 'Framed diploma display' },
  ],
  first_date: [
    { tr: 'İlk buluşmayı canlandıran bir akşam', en: 'An evening recreating your first date' },
    { tr: 'El yazısı mektup ve çiçek', en: 'Handwritten letter and flowers' },
  ],
  custom: [
    { tr: 'Kişiye özel anı hediyesi', en: 'Personalised keepsake' },
    { tr: 'Birlikte bir deneyim', en: 'An experience together' },
  ],
};

export type GiftSuggestion = {
  title: string;
  source: 'saved' | 'interest' | 'occasion';
  /** source === 'interest' ise ilgili ilgi alanı */
  interest?: string;
};

type Input = {
  interests: string[];
  savedIdeas: Pick<GiftIdea, 'title'>[];
  occasionKind?: OccasionKind;
  language: Language;
  limit?: number;
  /** Daha önce verilmiş hediyeler: tekrar önerilmez (büyük/küçük harf duyarsız) */
  givenTitles?: string[];
};

const customInterestIdea: Record<Language, (interest: string) => string> = {
  tr: (i) => `${i} temalı bir hediye veya deneyim`,
  en: (i) => `A ${i}-themed gift or experience`,
};

const titleKey = (title: string) => title.trim().toLocaleLowerCase();

export function suggestGifts({
  interests,
  savedIdeas,
  occasionKind,
  language,
  limit = 6,
  givenTitles = [],
}: Input): GiftSuggestion[] {
  const result: GiftSuggestion[] = [];
  const seen = new Set<string>();
  const given = new Set(givenTitles.map(titleKey));
  // aliases: aynı katalog önerisinin diğer dildeki adı (TR'de verilen hediye EN'de de önerilmez)
  const push = (s: GiftSuggestion, aliases: string[] = []) => {
    const key = titleKey(s.title);
    if (seen.has(key) || result.length >= limit) return;
    if ([s.title, ...aliases].some((a) => given.has(titleKey(a)))) return;
    seen.add(key);
    result.push(s);
  };

  for (const idea of savedIdeas) push({ title: idea.title, source: 'saved' });

  // İlgi alanları arasında sırayla dolaş ki tek bir alan tüm listeyi doldurmasın
  const pools = interests.map((interest) =>
    isPresetInterest(interest)
      ? CATALOG[interest].map((t) => ({ title: t[language], aliases: [t.tr, t.en], interest }))
      : [{ title: customInterestIdea[language](interest), aliases: [] as string[], interest }],
  );
  for (let round = 0; result.length < limit && pools.some((p) => p.length > round); round++) {
    for (const pool of pools) {
      const item = pool[round];
      if (item) push({ title: item.title, source: 'interest', interest: item.interest }, item.aliases);
    }
  }

  for (const t of BY_KIND[occasionKind ?? 'custom']) push({ title: t[language], source: 'occasion' }, [t.tr, t.en]);
  return result;
}
