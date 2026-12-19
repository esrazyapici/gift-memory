import { buildSampleData } from '@/domain/sample-data';
import type { Language } from '@/i18n/translations';

import type { Repositories } from './repositories';

/**
 * Örnek veri setini mevcut depolar üzerinden ekler (demo ve Supabase modunda aynı kurallar,
 * aynı doğrulama ve RLS geçerlidir). Eklenen kişi sayısını döndürür.
 */
export async function loadSampleData(
  repos: Pick<Repositories, 'people' | 'occasions' | 'giftIdeas' | 'memories' | 'gifts' | 'giftLists' | 'notifications'>,
  language: Language,
  today: string,
): Promise<number> {
  const data = buildSampleData(language, today);
  const { defaultReminderDays } = await repos.notifications.getSettings();

  for (const p of data.people) {
    const person = await repos.people.create({
      name: p.name,
      relationship: p.relationship,
      interests: p.interests,
      notes: p.notes,
    });
    const occasionIds: string[] = [];
    for (const o of p.occasions) {
      const created = await repos.occasions.create({ ...o, personId: person.id, reminderDays: defaultReminderDays });
      occasionIds.push(created.id);
    }
    for (const m of p.memories) await repos.memories.create({ personId: person.id, ...m });
    for (const i of p.ideas) await repos.giftIdeas.create({ personId: person.id, title: i.title, url: i.url, note: '' });
    for (const g of p.gifts) {
      await repos.gifts.create({
        personId: person.id,
        title: g.title,
        givenOn: g.givenOn,
        occasionId: g.occasionIndex === null ? null : occasionIds[g.occasionIndex] ?? null,
        price: g.price,
        currency: data.currency,
        rating: g.rating,
        reaction: g.reaction,
        sourceListItemId: null,
      });
    }
    for (const l of p.lists) {
      const list = await repos.giftLists.create({
        personId: person.id,
        title: l.title,
        budget: l.budget,
        currency: data.currency,
      });
      for (const item of l.items) {
        const created = await repos.giftLists.addItem({
          listId: list.id,
          title: item.title,
          price: item.price,
          url: item.url,
          note: '',
        });
        if (item.purchased) await repos.giftLists.setPurchased(created.id, true);
      }
    }
  }
  return data.people.length;
}
