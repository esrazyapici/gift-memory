import { todayISO } from '@/domain/dates';
import { dueReminders, reminderKey } from '@/domain/occasions';
import { kv } from '@/lib/kv';
import { supabase } from '@/lib/supabase';

import {
  DEFAULT_REMINDER_DAYS,
  type AppNotification,
  type GiftGiven,
  type GiftGivenInput,
  type GiftIdea,
  type GiftIdeaInput,
  type GiftList,
  type GiftListInput,
  type GiftListItem,
  type GiftListItemInput,
  type Memory,
  type MemoryInput,
  type Occasion,
  type OccasionInput,
  type Person,
  type PersonInput,
  type Session,
} from './types';

export interface PeopleRepository {
  list(): Promise<Person[]>;
  get(id: string): Promise<Person | null>;
  create(input: PersonInput): Promise<Person>;
  update(id: string, input: PersonInput): Promise<Person>;
  remove(id: string): Promise<void>;
}

export interface OccasionsRepository {
  list(): Promise<Occasion[]>;
  listForPerson(personId: string): Promise<Occasion[]>;
  get(id: string): Promise<Occasion | null>;
  create(input: OccasionInput): Promise<Occasion>;
  update(id: string, input: OccasionInput): Promise<Occasion>;
  remove(id: string): Promise<void>;
}

export interface GiftIdeasRepository {
  listForPerson(personId: string): Promise<GiftIdea[]>;
  create(input: GiftIdeaInput): Promise<GiftIdea>;
  remove(id: string): Promise<void>;
}

export interface MemoriesRepository {
  listForPerson(personId: string): Promise<Memory[]>;
  get(id: string): Promise<Memory | null>;
  create(input: MemoryInput): Promise<Memory>;
  update(id: string, input: MemoryInput): Promise<Memory>;
  remove(id: string): Promise<void>;
}

export interface GiftsGivenRepository {
  listForPerson(personId: string): Promise<GiftGiven[]>;
  get(id: string): Promise<GiftGiven | null>;
  create(input: GiftGivenInput): Promise<GiftGiven>;
  update(id: string, input: GiftGivenInput): Promise<GiftGiven>;
  remove(id: string): Promise<void>;
}

export interface GiftListsRepository {
  list(): Promise<GiftList[]>;
  listForPerson(personId: string): Promise<GiftList[]>;
  get(id: string): Promise<GiftList | null>;
  create(input: GiftListInput): Promise<GiftList>;
  update(id: string, input: GiftListInput): Promise<GiftList>;
  remove(id: string): Promise<void>;
  items(listId: string): Promise<GiftListItem[]>;
  addItem(input: GiftListItemInput): Promise<GiftListItem>;
  setPurchased(itemId: string, purchased: boolean): Promise<void>;
  removeItem(itemId: string): Promise<void>;
}

export type NotificationSettings = {
  notificationsEnabled: boolean;
  defaultReminderDays: number[];
  notifyHour: number;
};

export interface NotificationsRepository {
  /** Demo modunda vadesi gelen hatırlatmaları üretir; Supabase'de sunucu üretir (no-op). */
  sync(): Promise<void>;
  list(): Promise<AppNotification[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  getSettings(): Promise<NotificationSettings>;
  updateSettings(settings: NotificationSettings): Promise<void>;
  /** Cihazın saat dilimini sunucuya bildirir (hatırlatmalar yerel saatle gönderilir). */
  syncTimezone(timezone: string): Promise<void>;
}

export type Repositories = {
  people: PeopleRepository;
  occasions: OccasionsRepository;
  giftIdeas: GiftIdeasRepository;
  memories: MemoriesRepository;
  gifts: GiftsGivenRepository;
  giftLists: GiftListsRepository;
  notifications: NotificationsRepository;
};

const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
const byDate = (a: Occasion, b: Occasion) => a.date.localeCompare(b.date);
const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
/** Tarihi olanlar yeniden eskiye, tarihsizler en sonda (eklenme sırasına göre). */
const byDateDesc =
  <T extends { createdAt: string }>(date: (x: T) => string | null) =>
  (a: T, b: T) => {
    const da = date(a);
    const db = date(b);
    if (da && db && da !== db) return db.localeCompare(da);
    if (da && !db) return -1;
    if (!da && db) return 1;
    return newestFirst(a, b);
  };
const memorySort = byDateDesc<Memory>((m) => m.happenedOn);
const giftSort = byDateDesc<GiftGiven>((g) => g.givenOn);
const num = (v: number | string | null) => (v === null || v === undefined ? null : Number(v));
const DEFAULT_SETTINGS: NotificationSettings = {
  notificationsEnabled: true,
  defaultReminderDays: DEFAULT_REMINDER_DAYS,
  notifyHour: 9,
};

// =============================== Supabase ===============================

type PersonRow = {
  id: string;
  name: string;
  relationship: Person['relationship'];
  interests: string[] | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};
const PERSON_COLS = 'id,name,relationship,interests,notes,created_at,updated_at';
const personFromRow = (r: PersonRow): Person => ({
  id: r.id,
  name: r.name,
  relationship: r.relationship,
  interests: r.interests ?? [],
  notes: r.notes ?? '',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const personToRow = (i: PersonInput) => ({
  name: i.name,
  relationship: i.relationship,
  interests: i.interests,
  notes: i.notes || null,
});

type OccasionRow = {
  id: string;
  person_id: string;
  kind: Occasion['kind'];
  title: string | null;
  date: string;
  description: string | null;
  recurrence: Occasion['recurrence'];
  reminder_days: number[];
  created_at: string;
  updated_at: string;
};
const OCCASION_COLS = 'id,person_id,kind,title,date,description,recurrence,reminder_days,created_at,updated_at';
const occasionFromRow = (r: OccasionRow): Occasion => ({
  id: r.id,
  personId: r.person_id,
  kind: r.kind,
  title: r.title,
  date: r.date,
  description: r.description ?? '',
  recurrence: r.recurrence,
  reminderDays: r.reminder_days ?? [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const occasionToRow = (i: OccasionInput) => ({
  person_id: i.personId,
  kind: i.kind,
  title: i.title || null,
  date: i.date,
  description: i.description || null,
  recurrence: i.recurrence,
  reminder_days: i.reminderDays,
});

type IdeaRow = { id: string; person_id: string; title: string; url: string | null; note: string | null; created_at: string };
const IDEA_COLS = 'id,person_id,title,url,note,created_at';
const ideaFromRow = (r: IdeaRow): GiftIdea => ({
  id: r.id,
  personId: r.person_id,
  title: r.title,
  url: r.url,
  note: r.note ?? '',
  createdAt: r.created_at,
});

type MemoryRow = { id: string; person_id: string; body: string; happened_on: string | null; created_at: string; updated_at: string };
const MEMORY_COLS = 'id,person_id,body,happened_on,created_at,updated_at';
const memoryFromRow = (r: MemoryRow): Memory => ({
  id: r.id,
  personId: r.person_id,
  body: r.body,
  happenedOn: r.happened_on,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const memoryToRow = (i: MemoryInput) => ({ person_id: i.personId, body: i.body, happened_on: i.happenedOn });

type GiftRow = {
  id: string;
  person_id: string;
  title: string;
  given_on: string | null;
  occasion_id: string | null;
  price: number | string | null;
  currency: string | null;
  rating: number | null;
  reaction: string | null;
  source_list_item_id: string | null;
  created_at: string;
  updated_at: string;
};
const GIFT_COLS =
  'id,person_id,title,given_on,occasion_id,price,currency,rating,reaction,source_list_item_id,created_at,updated_at';
const giftFromRow = (r: GiftRow): GiftGiven => ({
  id: r.id,
  personId: r.person_id,
  title: r.title,
  givenOn: r.given_on,
  occasionId: r.occasion_id,
  price: num(r.price),
  currency: r.currency,
  rating: r.rating,
  reaction: r.reaction ?? '',
  sourceListItemId: r.source_list_item_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const giftToRow = (i: GiftGivenInput) => ({
  person_id: i.personId,
  title: i.title,
  given_on: i.givenOn,
  occasion_id: i.occasionId,
  price: i.price,
  currency: i.price === null ? null : i.currency,
  rating: i.rating,
  reaction: i.reaction || null,
  source_list_item_id: i.sourceListItemId,
});

type ListRow = {
  id: string;
  person_id: string | null;
  title: string;
  budget: number | string | null;
  currency: string | null;
  created_at: string;
  updated_at: string;
};
const LIST_COLS = 'id,person_id,title,budget,currency,created_at,updated_at';
const listFromRow = (r: ListRow): GiftList => ({
  id: r.id,
  personId: r.person_id,
  title: r.title,
  budget: num(r.budget),
  currency: r.currency ?? 'TRY',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const listToRow = (i: GiftListInput) => ({ person_id: i.personId, title: i.title, budget: i.budget, currency: i.currency });

type ItemRow = {
  id: string;
  list_id: string;
  title: string;
  url: string | null;
  price: number | string | null;
  note: string | null;
  is_purchased: boolean;
  created_at: string;
};
const ITEM_COLS = 'id,list_id,title,url,price,note,is_purchased,created_at';
const itemFromRow = (r: ItemRow): GiftListItem => ({
  id: r.id,
  listId: r.list_id,
  title: r.title,
  url: r.url,
  price: num(r.price),
  note: r.note ?? '',
  isPurchased: r.is_purchased,
  createdAt: r.created_at,
});

type NotificationRow = {
  id: string;
  occasion_id: string;
  person_id: string;
  person_name: string;
  occasion_kind: AppNotification['occasionKind'];
  occasion_title: string | null;
  occurrence_date: string;
  days_before: number;
  read_at: string | null;
  created_at: string;
};
const notificationFromRow = (r: NotificationRow): AppNotification => ({
  id: r.id,
  occasionId: r.occasion_id,
  personId: r.person_id,
  personName: r.person_name,
  occasionKind: r.occasion_kind,
  occasionTitle: r.occasion_title,
  occurrenceDate: r.occurrence_date,
  daysBefore: r.days_before,
  readAt: r.read_at,
  createdAt: r.created_at,
});

function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data as T;
}

function createSupabaseRepositories(userId: string): Repositories {
  const db = supabase!;
  return {
    people: {
      list: async () => check<PersonRow[]>(await db.from('people').select(PERSON_COLS).order('name')).map(personFromRow),
      get: async (id) => {
        const row = check<PersonRow | null>(await db.from('people').select(PERSON_COLS).eq('id', id).maybeSingle());
        return row ? personFromRow(row) : null;
      },
      create: async (input) =>
        personFromRow(check<PersonRow>(await db.from('people').insert(personToRow(input)).select(PERSON_COLS).single())),
      update: async (id, input) =>
        personFromRow(
          check<PersonRow>(await db.from('people').update(personToRow(input)).eq('id', id).select(PERSON_COLS).single()),
        ),
      remove: async (id) => {
        check(await db.from('people').delete().eq('id', id));
      },
    },
    occasions: {
      list: async () => check<OccasionRow[]>(await db.from('occasions').select(OCCASION_COLS)).map(occasionFromRow),
      listForPerson: async (personId) =>
        check<OccasionRow[]>(await db.from('occasions').select(OCCASION_COLS).eq('person_id', personId).order('date')).map(
          occasionFromRow,
        ),
      get: async (id) => {
        const row = check<OccasionRow | null>(await db.from('occasions').select(OCCASION_COLS).eq('id', id).maybeSingle());
        return row ? occasionFromRow(row) : null;
      },
      create: async (input) =>
        occasionFromRow(
          check<OccasionRow>(await db.from('occasions').insert(occasionToRow(input)).select(OCCASION_COLS).single()),
        ),
      update: async (id, input) =>
        occasionFromRow(
          check<OccasionRow>(
            await db.from('occasions').update(occasionToRow(input)).eq('id', id).select(OCCASION_COLS).single(),
          ),
        ),
      remove: async (id) => {
        check(await db.from('occasions').delete().eq('id', id));
      },
    },
    giftIdeas: {
      listForPerson: async (personId) =>
        check<IdeaRow[]>(
          await db.from('liked_items').select(IDEA_COLS).eq('person_id', personId).order('created_at', { ascending: false }),
        ).map(ideaFromRow),
      create: async (input) =>
        ideaFromRow(
          check<IdeaRow>(
            await db
              .from('liked_items')
              .insert({ person_id: input.personId, title: input.title, url: input.url, note: input.note || null })
              .select(IDEA_COLS)
              .single(),
          ),
        ),
      remove: async (id) => {
        check(await db.from('liked_items').delete().eq('id', id));
      },
    },
    memories: {
      listForPerson: async (personId) =>
        check<MemoryRow[]>(await db.from('memories').select(MEMORY_COLS).eq('person_id', personId))
          .map(memoryFromRow)
          .sort(memorySort),
      get: async (id) => {
        const row = check<MemoryRow | null>(await db.from('memories').select(MEMORY_COLS).eq('id', id).maybeSingle());
        return row ? memoryFromRow(row) : null;
      },
      create: async (input) =>
        memoryFromRow(check<MemoryRow>(await db.from('memories').insert(memoryToRow(input)).select(MEMORY_COLS).single())),
      update: async (id, input) =>
        memoryFromRow(
          check<MemoryRow>(await db.from('memories').update(memoryToRow(input)).eq('id', id).select(MEMORY_COLS).single()),
        ),
      remove: async (id) => {
        check(await db.from('memories').delete().eq('id', id));
      },
    },
    gifts: {
      listForPerson: async (personId) =>
        check<GiftRow[]>(await db.from('gifts_given').select(GIFT_COLS).eq('person_id', personId))
          .map(giftFromRow)
          .sort(giftSort),
      get: async (id) => {
        const row = check<GiftRow | null>(await db.from('gifts_given').select(GIFT_COLS).eq('id', id).maybeSingle());
        return row ? giftFromRow(row) : null;
      },
      create: async (input) =>
        giftFromRow(check<GiftRow>(await db.from('gifts_given').insert(giftToRow(input)).select(GIFT_COLS).single())),
      update: async (id, input) =>
        giftFromRow(
          check<GiftRow>(await db.from('gifts_given').update(giftToRow(input)).eq('id', id).select(GIFT_COLS).single()),
        ),
      remove: async (id) => {
        check(await db.from('gifts_given').delete().eq('id', id));
      },
    },
    giftLists: {
      list: async () =>
        check<ListRow[]>(await db.from('gift_lists').select(LIST_COLS).order('updated_at', { ascending: false })).map(
          listFromRow,
        ),
      listForPerson: async (personId) =>
        check<ListRow[]>(
          await db.from('gift_lists').select(LIST_COLS).eq('person_id', personId).order('updated_at', { ascending: false }),
        ).map(listFromRow),
      get: async (id) => {
        const row = check<ListRow | null>(await db.from('gift_lists').select(LIST_COLS).eq('id', id).maybeSingle());
        return row ? listFromRow(row) : null;
      },
      create: async (input) =>
        listFromRow(check<ListRow>(await db.from('gift_lists').insert(listToRow(input)).select(LIST_COLS).single())),
      update: async (id, input) =>
        listFromRow(
          check<ListRow>(await db.from('gift_lists').update(listToRow(input)).eq('id', id).select(LIST_COLS).single()),
        ),
      remove: async (id) => {
        check(await db.from('gift_lists').delete().eq('id', id));
      },
      items: async (listId) =>
        check<ItemRow[]>(await db.from('gift_list_items').select(ITEM_COLS).eq('list_id', listId).order('created_at')).map(
          itemFromRow,
        ),
      addItem: async (input) =>
        itemFromRow(
          check<ItemRow>(
            await db
              .from('gift_list_items')
              .insert({ list_id: input.listId, title: input.title, url: input.url, price: input.price, note: input.note || null })
              .select(ITEM_COLS)
              .single(),
          ),
        ),
      setPurchased: async (itemId, purchased) => {
        check(await db.from('gift_list_items').update({ is_purchased: purchased }).eq('id', itemId));
      },
      removeItem: async (itemId) => {
        check(await db.from('gift_list_items').delete().eq('id', itemId));
      },
    },
    notifications: {
      sync: async () => {},
      list: async () =>
        check<NotificationRow[]>(
          await db.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
        ).map(notificationFromRow),
      markRead: async (id) => {
        check(await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));
      },
      markAllRead: async () => {
        check(await db.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));
      },
      getSettings: async () => {
        const row = check<{ notifications_enabled: boolean; default_reminder_days: number[]; notify_hour: number } | null>(
          await db
            .from('profiles')
            .select('notifications_enabled,default_reminder_days,notify_hour')
            .eq('id', userId)
            .maybeSingle(),
        );
        return row
          ? {
              notificationsEnabled: row.notifications_enabled,
              defaultReminderDays: row.default_reminder_days,
              notifyHour: row.notify_hour,
            }
          : DEFAULT_SETTINGS;
      },
      updateSettings: async (s) => {
        check(
          await db
            .from('profiles')
            .update({
              notifications_enabled: s.notificationsEnabled,
              default_reminder_days: s.defaultReminderDays,
              notify_hour: s.notifyHour,
            })
            .eq('id', userId),
        );
      },
      syncTimezone: async (timezone) => {
        // Sunucu geçersiz saat dilimini reddeder; bu durumda mevcut değer korunur.
        await db.from('profiles').update({ timezone }).eq('id', userId);
      },
    },
  };
}

// ================================ Demo ================================

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function collection<T extends { id: string }>(key: string) {
  return {
    read: () => kv.getJSON<T[]>(key, []),
    write: (items: T[]) => kv.setJSON(key, items),
  };
}

/** Eski demo verisindeki person.birthday alanını özel güne taşır (bir kez çalışır). */
function migrateDemoData(userId: string) {
  const versionKey = `gm.demo.${userId}.schema`;
  if (kv.get(versionKey) === '2') return;
  const people = kv.getJSON<(Person & { birthday?: string | null })[]>(`gm.demo.${userId}.people`, []);
  const occasions = kv.getJSON<Occasion[]>(`gm.demo.${userId}.occasions`, []);
  const now = new Date().toISOString();
  for (const p of people) {
    if (p.birthday && !occasions.some((o) => o.personId === p.id && o.kind === 'birthday')) {
      occasions.push({
        id: newId(),
        personId: p.id,
        kind: 'birthday',
        title: null,
        date: p.birthday,
        description: '',
        recurrence: 'yearly',
        reminderDays: DEFAULT_REMINDER_DAYS,
        createdAt: now,
        updatedAt: now,
      });
    }
    delete p.birthday;
  }
  kv.setJSON(`gm.demo.${userId}.people`, people);
  kv.setJSON(`gm.demo.${userId}.occasions`, occasions);
  kv.set(versionKey, '2');
}

function createDemoRepositories(userId: string): Repositories {
  migrateDemoData(userId);
  const prefix = `gm.demo.${userId}`;
  const people = collection<Person>(`${prefix}.people`);
  const occasions = collection<Occasion>(`${prefix}.occasions`);
  const ideas = collection<GiftIdea>(`${prefix}.ideas`);
  const notifications = collection<AppNotification>(`${prefix}.notifications`);
  const memories = collection<Memory>(`${prefix}.memories`);
  const gifts = collection<GiftGiven>(`${prefix}.gifts`);
  const lists = collection<GiftList>(`${prefix}.lists`);
  const listItems = collection<GiftListItem>(`${prefix}.listItems`);
  const logKey = `${prefix}.notificationLog`;
  const settingsKey = `${prefix}.settings`;

  const update = <T extends { id: string }>(c: ReturnType<typeof collection<T>>, id: string, patch: Partial<T>) => {
    const items = c.read();
    const i = items.findIndex((x) => x.id === id);
    if (i < 0) throw new Error('not_found');
    items[i] = { ...items[i], ...patch };
    c.write(items);
    return items[i];
  };

  const getSettings = () => ({ ...DEFAULT_SETTINGS, ...kv.getJSON<Partial<NotificationSettings>>(settingsKey, {}) });

  return {
    people: {
      list: async () => people.read().sort(byName),
      get: async (id) => people.read().find((p) => p.id === id) ?? null,
      create: async (input) => {
        const now = new Date().toISOString();
        const person: Person = { ...input, id: newId(), createdAt: now, updatedAt: now };
        people.write([...people.read(), person]);
        return person;
      },
      update: async (id, input) => update(people, id, { ...input, updatedAt: new Date().toISOString() }),
      remove: async (id) => {
        // Veritabanındaki "on delete cascade" davranışının karşılığı
        const removedOccasions = new Set(occasions.read().filter((o) => o.personId === id).map((o) => o.id));
        people.write(people.read().filter((p) => p.id !== id));
        occasions.write(occasions.read().filter((o) => o.personId !== id));
        ideas.write(ideas.read().filter((i) => i.personId !== id));
        notifications.write(notifications.read().filter((n) => !removedOccasions.has(n.occasionId)));
        memories.write(memories.read().filter((m) => m.personId !== id));
        gifts.write(gifts.read().filter((g) => g.personId !== id));
        // Listeler korunur, kişiden ayrılır (on delete set null)
        lists.write(lists.read().map((l) => (l.personId === id ? { ...l, personId: null } : l)));
      },
    },
    occasions: {
      list: async () => occasions.read(),
      listForPerson: async (personId) => occasions.read().filter((o) => o.personId === personId).sort(byDate),
      get: async (id) => occasions.read().find((o) => o.id === id) ?? null,
      create: async (input) => {
        const now = new Date().toISOString();
        const occasion: Occasion = { ...input, id: newId(), createdAt: now, updatedAt: now };
        occasions.write([...occasions.read(), occasion]);
        return occasion;
      },
      update: async (id, input) => update(occasions, id, { ...input, updatedAt: new Date().toISOString() }),
      remove: async (id) => {
        occasions.write(occasions.read().filter((o) => o.id !== id));
        notifications.write(notifications.read().filter((n) => n.occasionId !== id));
        gifts.write(gifts.read().map((g) => (g.occasionId === id ? { ...g, occasionId: null } : g)));
      },
    },
    giftIdeas: {
      listForPerson: async (personId) =>
        ideas
          .read()
          .filter((i) => i.personId === personId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      create: async (input) => {
        const idea: GiftIdea = { ...input, id: newId(), createdAt: new Date().toISOString() };
        ideas.write([...ideas.read(), idea]);
        return idea;
      },
      remove: async (id) => ideas.write(ideas.read().filter((i) => i.id !== id)),
    },
    memories: {
      listForPerson: async (personId) => memories.read().filter((m) => m.personId === personId).sort(memorySort),
      get: async (id) => memories.read().find((m) => m.id === id) ?? null,
      create: async (input) => {
        const now = new Date().toISOString();
        const memory: Memory = { ...input, id: newId(), createdAt: now, updatedAt: now };
        memories.write([...memories.read(), memory]);
        return memory;
      },
      update: async (id, input) => update(memories, id, { ...input, updatedAt: new Date().toISOString() }),
      remove: async (id) => memories.write(memories.read().filter((m) => m.id !== id)),
    },
    gifts: {
      listForPerson: async (personId) => gifts.read().filter((g) => g.personId === personId).sort(giftSort),
      get: async (id) => gifts.read().find((g) => g.id === id) ?? null,
      create: async (input) => {
        // Veritabanındaki unique (source_list_item_id) kısıtının karşılığı
        if (input.sourceListItemId && gifts.read().some((g) => g.sourceListItemId === input.sourceListItemId)) {
          throw new Error('duplicate');
        }
        const now = new Date().toISOString();
        const gift: GiftGiven = { ...input, id: newId(), createdAt: now, updatedAt: now };
        gifts.write([...gifts.read(), gift]);
        return gift;
      },
      update: async (id, input) => update(gifts, id, { ...input, updatedAt: new Date().toISOString() }),
      remove: async (id) => gifts.write(gifts.read().filter((g) => g.id !== id)),
    },
    giftLists: {
      list: async () => lists.read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      listForPerson: async (personId) =>
        lists
          .read()
          .filter((l) => l.personId === personId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      get: async (id) => lists.read().find((l) => l.id === id) ?? null,
      create: async (input) => {
        const now = new Date().toISOString();
        const list: GiftList = { ...input, id: newId(), createdAt: now, updatedAt: now };
        lists.write([...lists.read(), list]);
        return list;
      },
      update: async (id, input) => update(lists, id, { ...input, updatedAt: new Date().toISOString() }),
      remove: async (id) => {
        const removed = new Set(listItems.read().filter((i) => i.listId === id).map((i) => i.id));
        lists.write(lists.read().filter((l) => l.id !== id));
        listItems.write(listItems.read().filter((i) => i.listId !== id));
        gifts.write(
          gifts.read().map((g) => (g.sourceListItemId && removed.has(g.sourceListItemId) ? { ...g, sourceListItemId: null } : g)),
        );
      },
      items: async (listId) =>
        listItems
          .read()
          .filter((i) => i.listId === listId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      addItem: async (input) => {
        const item: GiftListItem = { ...input, id: newId(), isPurchased: false, createdAt: new Date().toISOString() };
        listItems.write([...listItems.read(), item]);
        return item;
      },
      setPurchased: async (itemId, purchased) => {
        update(listItems, itemId, { isPurchased: purchased });
      },
      removeItem: async (itemId) => {
        listItems.write(listItems.read().filter((i) => i.id !== itemId));
        gifts.write(gifts.read().map((g) => (g.sourceListItemId === itemId ? { ...g, sourceListItemId: null } : g)));
      },
    },
    notifications: {
      // Sunucudaki claim_due_reminders'ın yerel karşılığı: aynı anahtar bir kez üretilir.
      sync: async () => {
        const settings = getSettings();
        if (!settings.notificationsEnabled || new Date().getHours() < settings.notifyHour) return;
        const log = new Set(kv.getJSON<string[]>(logKey, []));
        const allPeople = new Map(people.read().map((p) => [p.id, p]));
        const allOccasions = new Map(occasions.read().map((o) => [o.id, o]));
        const created: AppNotification[] = [];
        for (const r of dueReminders([...allOccasions.values()], todayISO())) {
          const key = reminderKey(r);
          const o = allOccasions.get(r.occasionId)!;
          const p = allPeople.get(o.personId);
          if (log.has(key) || !p) continue;
          log.add(key);
          created.push({
            id: newId(),
            occasionId: o.id,
            personId: p.id,
            personName: p.name,
            occasionKind: o.kind,
            occasionTitle: o.title,
            occurrenceDate: r.occurrenceDate,
            daysBefore: r.daysBefore,
            readAt: null,
            createdAt: new Date().toISOString(),
          });
        }
        if (created.length) {
          notifications.write([...created, ...notifications.read()].slice(0, 100));
          kv.setJSON(logKey, [...log].slice(-1000));
        }
      },
      list: async () => notifications.read().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      markRead: async (id) => {
        update(notifications, id, { readAt: new Date().toISOString() });
      },
      markAllRead: async () => {
        const now = new Date().toISOString();
        notifications.write(notifications.read().map((n) => (n.readAt ? n : { ...n, readAt: now })));
      },
      getSettings: async () => getSettings(),
      updateSettings: async (s) => kv.setJSON(settingsKey, s),
      syncTimezone: async () => {},
    },
  };
}

export function createRepositories(session: Session): Repositories {
  return session.mode === 'supabase'
    ? createSupabaseRepositories(session.user.id)
    : createDemoRepositories(session.user.id);
}
