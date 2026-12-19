import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GiftSuggestions } from '@/components/gm/gift-suggestions';
import { countdownLabel, interestLabel, occasionName, reminderLabel } from '@/components/gm/labels';
import { Avatar } from '@/components/gm/person-card';
import { RowCard, RowList } from '@/components/gm/rows';
import {
  BackLink,
  Button,
  Card,
  FormError,
  Loading,
  MutedText,
  Screen,
  SectionHeader,
  TextField,
  Title,
} from '@/components/gm/ui';
import { Brand } from '@/constants/theme';
import type { GiftGiven, GiftIdea, GiftList, Memory, Occasion, Person } from '@/data/types';
import { formatDisplayDate } from '@/data/validation';
import { daysBetween, todayISO } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { nextOccurrence, upcomingOccasions } from '@/domain/occasions';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';
import { useAuthedSession } from '@/providers/session-provider';

type Data = {
  person: Person;
  occasions: Occasion[];
  ideas: GiftIdea[];
  memories: Memory[];
  gifts: GiftGiven[];
  lists: GiftList[];
};
const MEMORY_PREVIEW = 3;

export default function PersonDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();
  const { people, occasions, giftIdeas, memories, gifts, giftLists } = useAuthedSession();
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaUrl, setIdeaUrl] = useState('');
  const [ideaError, setIdeaError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const person = await people.get(id);
      if (!person) return setData(null);
      const [o, i, m, g, l] = await Promise.all([
        occasions.listForPerson(id),
        giftIdeas.listForPerson(id),
        memories.listForPerson(id),
        gifts.listForPerson(id),
        giftLists.listForPerson(id),
      ]);
      setData({ person, occasions: o, ideas: i, memories: m, gifts: g, lists: l });
    } catch {
      setData(null);
    }
  }, [people, occasions, giftIdeas, memories, gifts, giftLists, id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const goHome = () => router.replace('/home');
  const back = () => (router.canGoBack() ? router.back() : goHome());

  const remove = async () => {
    setDeleting(true);
    try {
      await people.remove(id);
      goHome();
    } catch {
      setError(t.common.genericError);
      setDeleting(false);
    }
  };

  const addIdea = async (title: string, url: string | null) => {
    await giftIdeas.create({ personId: id, title, url, note: '' });
    await load();
  };

  const submitIdea = async () => {
    const title = ideaTitle.trim();
    const url = ideaUrl.trim();
    if (!title) return setIdeaError(t.ideas.titleRequired);
    if (url && !/^https?:\/\/\S+$/i.test(url)) return setIdeaError(t.ideas.linkInvalid);
    setIdeaError(null);
    try {
      await addIdea(title.slice(0, 200), url || null);
      setIdeaTitle('');
      setIdeaUrl('');
    } catch {
      setIdeaError(t.common.genericError);
    }
  };

  if (data === undefined) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (data === null) {
    return (
      <Screen>
        <BackLink label={t.common.back} onPress={back} />
        <FormError message={t.people.notFound} />
      </Screen>
    );
  }

  const { person, ideas } = data;
  const today = todayISO();
  const nearest = upcomingOccasions(data.occasions, today, 366)[0];

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={back} />

      <View style={styles.hero}>
        <Avatar name={person.name} size={84} />
        <Title>{person.name}</Title>
        <Text style={styles.relationship}>{t.people.relationships[person.relationship]}</Text>
        {nearest && (
          <Text style={styles.countdown}>
            {occasionName(t, nearest.occasion)} — {countdownLabel(t, nearest.daysLeft)}
          </Text>
        )}
      </View>

      <FormError message={error} />

      {/* Özel günler */}
      <SectionHeader
        title={t.occasions.title}
        action={{
          label: `+ ${t.occasions.add}`,
          onPress: () => router.push({ pathname: '/people/[id]/occasions/new', params: { id } }),
        }}
      />
      {data.occasions.length === 0 ? (
        <MutedText>{t.occasions.empty}</MutedText>
      ) : (
        <View style={styles.list}>
          {data.occasions.map((o) => {
            const next = nextOccurrence(o.date, o.recurrence, today);
            const days = next ? daysBetween(today, next) : null;
            return (
              <Pressable
                key={o.id}
                accessibilityRole="button"
                accessibilityLabel={occasionName(t, o)}
                onPress={() =>
                  router.push({ pathname: '/people/[id]/occasions/[occasionId]', params: { id, occasionId: o.id } })
                }
                style={({ pressed }) => [styles.occasion, pressed && styles.pressed]}>
                <View style={styles.flex}>
                  <Text style={styles.occasionName}>{occasionName(t, o)}</Text>
                  <Text style={styles.occasionMeta}>
                    {formatDisplayDate(o.date)} · {t.occasions.recurrences[o.recurrence]}
                  </Text>
                  <Text style={styles.occasionMeta} numberOfLines={1}>
                    🔔{' '}
                    {o.reminderDays.length
                      ? o.reminderDays.map((d) => reminderLabel(t, d)).join(', ')
                      : t.occasions.remindersNone}
                  </Text>
                </View>
                <Text style={styles.days}>{days === null ? t.occasions.past : countdownLabel(t, days)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* İlgi alanları */}
      <SectionHeader
        title={t.people.interests}
        action={{
          label: t.common.edit,
          onPress: () => router.push({ pathname: '/people/[id]/edit', params: { id } }),
        }}
      />
      {person.interests.length ? (
        <View style={styles.tags}>
          {person.interests.map((i) => (
            <View key={i} style={styles.tag}>
              <Text style={styles.tagText}>{interestLabel(t, i)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <MutedText>{t.people.noInterests}</MutedText>
      )}

      {/* Öneriler */}
      <SectionHeader
        title={
          nearest ? format(t.suggestions.forOccasion, { occasion: occasionName(t, nearest.occasion) }) : t.suggestions.title
        }
      />
      <Card>
        <GiftSuggestions
          interests={person.interests}
          ideas={ideas}
          occasionKind={nearest?.occasion.kind}
          onSave={(title) => addIdea(title, null)}
          givenTitles={data.gifts.map((g) => g.title)}
          showNote
        />
        {data.gifts.length > 0 ? <MutedText>{t.gifts.alreadyGiven}</MutedText> : null}
      </Card>

      {/* Hediye fikirleri */}
      <SectionHeader title={t.ideas.title} />
      <Card>
        {ideas.length === 0 ? <MutedText>{t.ideas.empty}</MutedText> : null}
        {ideas.map((idea) => (
          <View key={idea.id} style={styles.ideaRow}>
            <View style={styles.flex}>
              <Text style={styles.ideaTitle}>{idea.title}</Text>
              {idea.url ? (
                <Text style={styles.ideaUrl} numberOfLines={1}>
                  {idea.url}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.ideas.remove}: ${idea.title}`}
              hitSlop={8}
              onPress={async () => {
                await giftIdeas.remove(idea.id);
                await load();
              }}>
              <Text style={styles.remove}>{t.ideas.remove}</Text>
            </Pressable>
          </View>
        ))}
        <TextField label="" placeholder={t.ideas.placeholder} value={ideaTitle} onChangeText={setIdeaTitle} maxLength={200} accessibilityLabel={t.ideas.placeholder} />
        <TextField
          label=""
          placeholder={t.ideas.linkPlaceholder}
          value={ideaUrl}
          onChangeText={setIdeaUrl}
          autoCapitalize="none"
          keyboardType="url"
          maxLength={500}
          error={ideaError}
          accessibilityLabel={t.ideas.linkPlaceholder}
        />
        <Button label={t.ideas.add} variant="secondary" onPress={submitIdea} />
      </Card>

      {/* Anılar */}
      <SectionHeader
        title={t.memories.title}
        action={{
          label: `+ ${t.memories.add}`,
          onPress: () => router.push({ pathname: '/people/[id]/memories/new', params: { id } }),
        }}
      />
      {data.memories.length === 0 ? (
        <MutedText>{t.memories.empty}</MutedText>
      ) : (
        <RowList>
          {data.memories.slice(0, MEMORY_PREVIEW).map((m) => (
            <RowCard
              key={m.id}
              title={m.body}
              subtitle={m.happenedOn ? formatDisplayDate(m.happenedOn) : null}
              onPress={() =>
                router.push({ pathname: '/people/[id]/memories/[memoryId]', params: { id, memoryId: m.id } })
              }
            />
          ))}
          {data.memories.length > MEMORY_PREVIEW ? (
            <Button
              label={format(t.memories.seeAll, { count: data.memories.length })}
              variant="ghost"
              onPress={() => router.push({ pathname: '/people/[id]/memories', params: { id } })}
            />
          ) : null}
        </RowList>
      )}

      {/* Verilen hediyeler */}
      <SectionHeader
        title={t.gifts.title}
        action={{
          label: `+ ${t.gifts.add}`,
          onPress: () => router.push({ pathname: '/people/[id]/gifts/new', params: { id } }),
        }}
      />
      {data.gifts.length === 0 ? (
        <MutedText>{t.gifts.empty}</MutedText>
      ) : (
        <RowList>
          {data.gifts.map((g) => {
            const occasion = g.occasionId ? data.occasions.find((o) => o.id === g.occasionId) : undefined;
            const subtitle = [
              g.givenOn ? formatDisplayDate(g.givenOn) : null,
              occasion ? occasionName(t, occasion) : null,
              g.price !== null && g.currency ? formatMoney(g.price, g.currency, language) : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <RowCard
                key={g.id}
                title={g.title}
                subtitle={subtitle || null}
                meta={g.reaction || null}
                right={g.rating ? '★'.repeat(g.rating) : null}
                onPress={() => router.push({ pathname: '/people/[id]/gifts/[giftId]', params: { id, giftId: g.id } })}
              />
            );
          })}
        </RowList>
      )}

      {/* Hediye listeleri */}
      <SectionHeader
        title={t.lists.title}
        action={{
          label: `+ ${t.lists.add}`,
          onPress: () => router.push({ pathname: '/lists/new', params: { personId: id } }),
        }}
      />
      {data.lists.length === 0 ? (
        <MutedText>{t.lists.personEmpty}</MutedText>
      ) : (
        <RowList>
          {data.lists.map((l) => (
            <RowCard
              key={l.id}
              title={l.title}
              subtitle={l.budget !== null ? formatMoney(l.budget, l.currency, language) : null}
              right="›"
              onPress={() => router.push({ pathname: '/lists/[listId]', params: { listId: l.id } })}
            />
          ))}
        </RowList>
      )}

      {/* Notlar */}
      {person.notes ? (
        <>
          <SectionHeader title={t.people.notes} />
          <Card>
            <Text style={styles.notes}>{person.notes}</Text>
          </Card>
        </>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={t.common.edit}
          variant="secondary"
          onPress={() => router.push({ pathname: '/people/[id]/edit', params: { id } })}
        />
        {confirmDelete ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>{t.people.deleteConfirm}</Text>
            <Button label={t.common.delete} variant="danger" onPress={remove} loading={deleting} />
            <Button label={t.common.cancel} variant="ghost" onPress={() => setConfirmDelete(false)} />
          </View>
        ) : (
          <Button label={t.common.delete} variant="ghost" onPress={() => setConfirmDelete(true)} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  hero: { alignItems: 'center', gap: 6, marginVertical: 12 },
  relationship: { fontSize: 13, letterSpacing: 1.4, textTransform: 'uppercase', color: Brand.inkSoft },
  countdown: { marginTop: 6, fontSize: 15, fontStyle: 'italic', color: Brand.gold, textAlign: 'center' },
  list: { gap: 10 },
  occasion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  occasionName: { fontSize: 16, fontWeight: '600', color: Brand.ink },
  occasionMeta: { fontSize: 13, color: Brand.inkSoft, marginTop: 2 },
  days: { fontSize: 13, fontWeight: '600', color: Brand.gold },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Brand.ivory, borderWidth: 1, borderColor: Brand.line },
  tagText: { fontSize: 14, color: Brand.ink },
  ideaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ideaTitle: { fontSize: 15, color: Brand.ink },
  ideaUrl: { fontSize: 12, color: Brand.inkSoft },
  remove: { fontSize: 13, color: '#9A4F4F' },
  notes: { fontSize: 15, lineHeight: 22, color: Brand.ink },
  actions: { gap: 8, marginTop: 16 },
  confirm: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: '#F6E7E2' },
  confirmText: { fontSize: 14, lineHeight: 20, color: '#8A4A40', textAlign: 'center' },
});
