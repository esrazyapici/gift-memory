export type AuthMode = 'supabase' | 'demo';

export type AppUser = {
  id: string;
  email: string;
  displayName: string;
};

export type Session = {
  user: AppUser;
  mode: AuthMode;
};

export const RELATIONSHIPS = ['partner', 'family', 'friend', 'colleague', 'other'] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export type Person = {
  id: string;
  name: string;
  relationship: Relationship;
  /** Hazır ilgi alanı anahtarları (ör. 'technology') ve kullanıcı tanımlı metinler */
  interests: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type PersonInput = Pick<Person, 'name' | 'relationship' | 'interests' | 'notes'>;

export const OCCASION_KINDS = [
  'birthday',
  'met_anniversary',
  'wedding_anniversary',
  'graduation',
  'first_date',
  'custom',
] as const;
export type OccasionKind = (typeof OCCASION_KINDS)[number];

export const RECURRENCES = ['yearly', 'monthly', 'once'] as const;
export type Recurrence = (typeof RECURRENCES)[number];

/** Seçilebilir hatırlatma günleri (0 = özel günün kendisi). Veritabanı kısıtıyla aynı. */
export const REMINDER_DAY_OPTIONS = [30, 14, 7, 3, 1, 0] as const;
export const DEFAULT_REMINDER_DAYS = [7, 3, 1, 0];

export type Occasion = {
  id: string;
  personId: string;
  kind: OccasionKind;
  /** Hazır türlerde boş olabilir; 'custom' türde zorunlu */
  title: string | null;
  /** ISO tarih: YYYY-MM-DD */
  date: string;
  description: string;
  recurrence: Recurrence;
  reminderDays: number[];
  createdAt: string;
  updatedAt: string;
};

export type OccasionInput = Pick<
  Occasion,
  'personId' | 'kind' | 'title' | 'date' | 'description' | 'recurrence' | 'reminderDays'
>;

/** Kişi için kaydedilmiş hediye fikri (veritabanında liked_items). */
export type GiftIdea = {
  id: string;
  personId: string;
  title: string;
  url: string | null;
  note: string;
  createdAt: string;
};

export type GiftIdeaInput = Pick<GiftIdea, 'personId' | 'title' | 'url' | 'note'>;

/** Kişiyle ilgili tarihli anı veya not (memories). */
export type Memory = {
  id: string;
  personId: string;
  body: string;
  /** ISO tarih; isteğe bağlı */
  happenedOn: string | null;
  createdAt: string;
  updatedAt: string;
};
export type MemoryInput = Pick<Memory, 'personId' | 'body' | 'happenedOn'>;

export const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Verilmiş hediye (gifts_given). */
export type GiftGiven = {
  id: string;
  personId: string;
  title: string;
  givenOn: string | null;
  occasionId: string | null;
  price: number | null;
  currency: string | null;
  /** 1–5 arası beğeni puanı */
  rating: number | null;
  reaction: string;
  /** Listeden aktarıldıysa kaynak ürün (aynı ürün iki kez kaydedilemez) */
  sourceListItemId: string | null;
  createdAt: string;
  updatedAt: string;
};
export type GiftGivenInput = Omit<GiftGiven, 'id' | 'createdAt' | 'updatedAt'>;

export type GiftList = {
  id: string;
  /** Boşsa genel liste */
  personId: string | null;
  title: string;
  budget: number | null;
  currency: string;
  createdAt: string;
  updatedAt: string;
};
export type GiftListInput = Pick<GiftList, 'personId' | 'title' | 'budget' | 'currency'>;

export type GiftListItem = {
  id: string;
  listId: string;
  title: string;
  url: string | null;
  price: number | null;
  note: string;
  isPurchased: boolean;
  createdAt: string;
};
export type GiftListItemInput = Pick<GiftListItem, 'listId' | 'title' | 'url' | 'price' | 'note'>;

export type AppNotification = {
  id: string;
  occasionId: string;
  personId: string;
  personName: string;
  occasionKind: OccasionKind;
  occasionTitle: string | null;
  occurrenceDate: string;
  daysBefore: number;
  readAt: string | null;
  createdAt: string;
};

/** Kullanıcıya gösterilecek hata kodları (çeviri anahtarlarına eşlenir). */
export type AuthErrorCode =
  | 'invalidCredentials'
  | 'emailTaken'
  | 'emailNotConfirmed'
  | 'weakPassword'
  | 'network'
  | 'rateLimited'
  | 'unknown';

export class AppError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code);
  }
}
