// Bildirim metinleri (Deno ve Jest'te çalışır; dış bağımlılık yok).

export type DueRow = {
  notification_id: string;
  user_id: string;
  language: string;
  person_id: string;
  person_name: string;
  occasion_id: string;
  occasion_kind: string;
  occasion_title: string | null;
  occurrence_date: string;
  days_before: number;
};

const KINDS: Record<string, Record<'tr' | 'en', string>> = {
  birthday: { tr: 'Doğum günü', en: 'Birthday' },
  met_anniversary: { tr: 'Tanışma yıl dönümü', en: 'Day we met' },
  wedding_anniversary: { tr: 'Evlilik yıl dönümü', en: 'Wedding anniversary' },
  graduation: { tr: 'Mezuniyet günü', en: 'Graduation day' },
  first_date: { tr: 'İlk buluşma', en: 'First date' },
  custom: { tr: 'Özel gün', en: 'Special day' },
};

export function buildMessage(row: DueRow) {
  const lang = row.language === 'en' ? 'en' : 'tr';
  const occasion = row.occasion_title?.trim() || KINDS[row.occasion_kind]?.[lang] || KINDS.custom[lang];
  const d = row.days_before;
  const body =
    lang === 'tr'
      ? d === 0
        ? `${occasion}: bugün! Hediye önerilerine göz atın.`
        : d === 1
          ? `${occasion}: yarın. Hediyeniz hazır mı?`
          : `${occasion}: ${d} gün kaldı. Hediye önerilerine göz atın.`
      : d === 0
        ? `${occasion}: today! Take a look at gift ideas.`
        : d === 1
          ? `${occasion}: tomorrow. Is your gift ready?`
          : `${occasion}: ${d} days left. Take a look at gift ideas.`;
  return {
    title: row.person_name,
    body,
    // Aynı hatırlatma için cihazda tekil etiket (tekrar gelirse üst üste biner)
    tag: `${row.occasion_id}:${row.occurrence_date}:${d}`,
    url: `/people/${row.person_id}`,
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
