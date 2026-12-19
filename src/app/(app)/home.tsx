import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GiftSuggestions } from '@/components/gm/gift-suggestions';
import { countdownLabel, occasionName } from '@/components/gm/labels';
import { PersonCard } from '@/components/gm/person-card';
import {
  Button,
  Card,
  DemoBadge,
  FormError,
  Loading,
  MutedText,
  Screen,
  SectionHeader,
  Subtitle,
  Title,
} from '@/components/gm/ui';
import { LanguageSwitch } from '@/components/welcome/language-switch';
import { Brand } from '@/constants/theme';
import { authService } from '@/data/auth-service';
import { loadSampleData } from '@/data/seed';
import type { GiftIdea, Person } from '@/data/types';
import { todayISO } from '@/domain/dates';
import { upcomingOccasions, type UpcomingOccasion } from '@/domain/occasions';
import { useLanguage } from '@/i18n/language-context';
import { syncLocalSchedule } from '@/notifications/device';
import { format } from '@/i18n/translations';
import { useAuthedSession } from '@/providers/session-provider';

const SUGGESTION_WINDOW_DAYS = 7;

type Data = {
  people: Person[];
  upcoming: (UpcomingOccasion & { person: Person; ideas?: GiftIdea[]; given?: string[] })[];
  nextByPerson: Map<string, UpcomingOccasion>;
  unread: number;
};

export default function HomeScreen() {
  const { t, language } = useLanguage();
  const repos = useAuthedSession();
  const { session, people, occasions, giftIdeas, gifts, notifications } = repos;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      await notifications.sync();
      const [list, allOccasions, notes] = await Promise.all([people.list(), occasions.list(), notifications.list()]);
      const byId = new Map(list.map((p) => [p.id, p]));
      const today = todayISO();
      const upcomingAll = upcomingOccasions(allOccasions, today, 366);
      const nextByPerson = new Map<string, UpcomingOccasion>();
      for (const u of upcomingAll) if (!nextByPerson.has(u.occasion.personId)) nextByPerson.set(u.occasion.personId, u);

      const upcoming = await Promise.all(
        upcomingAll
          .filter((u) => u.daysLeft <= 30 && byId.has(u.occasion.personId))
          .map(async (u) => ({
            ...u,
            person: byId.get(u.occasion.personId)!,
            // Özel güne 7 gün veya daha az kaldıysa öneri için kayıtlı fikirleri de yükle
            ideas: u.daysLeft <= SUGGESTION_WINDOW_DAYS ? await giftIdeas.listForPerson(u.occasion.personId) : undefined,
            // Daha önce verilen hediyeler tekrar önerilmez
            given:
              u.daysLeft <= SUGGESTION_WINDOW_DAYS
                ? (await gifts.listForPerson(u.occasion.personId)).map((g) => g.title)
                : undefined,
          })),
      );
      setData({ people: list, upcoming, nextByPerson, unread: notes.filter((n) => !n.readAt).length });
      // Demo modunda iOS/Android: değişen özel günlere göre cihazdaki hatırlatmaları yeniden planla
      syncLocalSchedule({ session, repos: { people, occasions, notifications }, t }).catch(() => {});
    } catch {
      setError(true);
    }
  }, [people, occasions, giftIdeas, gifts, notifications, session, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const name = session.user.displayName || session.user.email;

  return (
    <Screen>
      <View style={styles.topBar}>
        <LanguageSwitch />
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t.home.notifications}${data?.unread ? ` (${data.unread})` : ''}`}
            hitSlop={8}
            onPress={() => router.push('/notifications')}
            style={styles.bell}>
            <Text style={styles.bellIcon}>🔔</Text>
            {data?.unread ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{data.unread > 9 ? '9+' : data.unread}</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => authService.signOut()}>
            <Text style={styles.signOut}>{t.auth.signOut}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.header}>
        <Subtitle>{format(t.people.greeting, { name })}</Subtitle>
        <Title>{t.people.title}</Title>
      </View>

      <DemoBadge />

      {error ? (
        <View style={styles.gap}>
          <FormError message={t.common.genericError} />
          <Button label={t.common.retry} variant="secondary" onPress={load} />
        </View>
      ) : data === null ? (
        <Loading />
      ) : (
        <>
          <SectionHeader title={t.home.upcoming} />
          {data.upcoming.length === 0 ? (
            <MutedText>{t.home.upcomingEmpty}</MutedText>
          ) : (
            <View style={styles.gap}>
              {data.upcoming.map((u) => (
                <Card key={`${u.occasion.id}-${u.date}`}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/people/[id]', params: { id: u.person.id } })}
                    style={styles.upcomingRow}>
                    <View style={styles.flex}>
                      <Text style={styles.upcomingPerson}>{u.person.name}</Text>
                      <Text style={styles.upcomingOccasion}>{occasionName(t, u.occasion)}</Text>
                    </View>
                    <View style={[styles.pill, u.daysLeft <= SUGGESTION_WINDOW_DAYS && styles.pillSoon]}>
                      <Text style={styles.pillText}>{countdownLabel(t, u.daysLeft)}</Text>
                    </View>
                  </Pressable>
                  {u.ideas ? (
                    <View style={styles.suggestions}>
                      <Text style={styles.suggestionsTitle}>{t.suggestions.title}</Text>
                      <GiftSuggestions
                        interests={u.person.interests}
                        ideas={u.ideas}
                        occasionKind={u.occasion.kind}
                        givenTitles={u.given}
                        limit={3}
                      />
                    </View>
                  ) : null}
                </Card>
              ))}
            </View>
          )}

          <SectionHeader title={t.home.people} />
          {data.people.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t.people.empty}</Text>
              <Text style={styles.emptyHint}>{t.people.emptyHint}</Text>
              <View style={styles.sample}>
                <Text style={styles.emptyHint}>{t.home.sampleHint}</Text>
                <Button
                  label={t.home.sampleButton}
                  variant="secondary"
                  loading={seeding}
                  onPress={async () => {
                    setSeeding(true);
                    setSeedError(null);
                    try {
                      await loadSampleData(repos, language, todayISO());
                      await load();
                    } catch {
                      // Yarıda kalan örnek veriler kişi silinerek temizlenebilir; yeniden yükle
                      setSeedError(t.common.genericError);
                      await load();
                    } finally {
                      setSeeding(false);
                    }
                  }}
                />
                <FormError message={seedError} />
              </View>
            </View>
          ) : (
            <View style={styles.list}>
              {data.people.map((p) => (
                <PersonCard
                  key={p.id}
                  person={p}
                  next={data.nextByPerson.get(p.id)}
                  onPress={() => router.push({ pathname: '/people/[id]', params: { id: p.id } })}
                />
              ))}
            </View>
          )}
        </>
      )}

      <View style={styles.footer}>
        <Button label={t.people.add} onPress={() => router.push('/people/new')} />
        <Button label={t.home.lists} variant="secondary" onPress={() => router.push('/lists')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  bell: { padding: 2 },
  bellIcon: { fontSize: 20 },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Brand.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: Brand.ivory, fontSize: 11, fontWeight: '700' },
  signOut: { color: Brand.gold, fontSize: 14, fontWeight: '600' },
  header: { gap: 2, marginTop: 20 },
  gap: { gap: 12 },
  list: { gap: 10 },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  upcomingPerson: { fontSize: 17, fontWeight: '600', color: Brand.ink },
  upcomingOccasion: { fontSize: 14, color: Brand.inkSoft, marginTop: 2 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Brand.cream },
  pillSoon: { backgroundColor: Brand.champagne },
  pillText: { fontSize: 13, fontWeight: '600', color: Brand.ink },
  suggestions: { gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Brand.line },
  suggestionsTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: Brand.inkSoft,
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 40,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Brand.champagne,
  },
  emptyTitle: { fontSize: 17, color: Brand.ink, fontWeight: '600', textAlign: 'center' },
  sample: { alignSelf: 'stretch', gap: 10, marginTop: 12 },
  emptyHint: { fontSize: 14, color: Brand.inkSoft, textAlign: 'center', lineHeight: 20 },
  footer: { marginTop: 'auto', paddingTop: 16, gap: 8 },
});
