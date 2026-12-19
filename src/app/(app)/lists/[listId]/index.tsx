import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DeleteSection } from '@/components/gm/rows';
import { BackLink, Button, Card, FormError, Loading, MutedText, Notice, Screen, SectionHeader, TextField, Title } from '@/components/gm/ui';
import { Brand } from '@/constants/theme';
import type { GiftGiven, GiftList, GiftListItem, Person } from '@/data/types';
import { todayISO } from '@/domain/dates';
import { budgetSummary, formatMoney, parsePrice } from '@/domain/money';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';
import { useAuthedSession } from '@/providers/session-provider';

type Data = { list: GiftList; items: GiftListItem[]; person: Person | null; given: GiftGiven[] };

export default function ListDetailScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { t, language } = useLanguage();
  const { giftLists, people, gifts } = useAuthedSession();
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [url, setUrl] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/lists'));

  const load = useCallback(async () => {
    try {
      const list = await giftLists.get(listId);
      if (!list) return setData(null);
      const [items, person, given] = await Promise.all([
        giftLists.items(listId),
        list.personId ? people.get(list.personId) : Promise.resolve(null),
        list.personId ? gifts.listForPerson(list.personId) : Promise.resolve([]),
      ]);
      setData({ list, items, person, given });
    } catch {
      setData(null);
    }
  }, [giftLists, people, gifts, listId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch {
      setError(t.common.genericError);
    }
  };

  const addItem = async () => {
    const name = title.trim();
    const link = url.trim();
    const amount = parsePrice(price);
    if (!name) return setItemError(t.lists.itemRequired);
    if (amount === undefined) return setItemError(t.gifts.priceInvalid);
    if (link && !/^https?:\/\/\S+$/i.test(link)) return setItemError(t.lists.linkInvalid);
    setItemError(null);
    await run(async () => {
      await giftLists.addItem({ listId, title: name.slice(0, 200), price: amount, url: link || null, note: '' });
      setTitle('');
      setPrice('');
      setUrl('');
    });
  };

  const markGiven = async (item: GiftListItem, list: GiftList) => {
    if (!list.personId) return;
    setNotice(null);
    await run(async () => {
      const gift = await gifts.create({
        personId: list.personId!,
        title: item.title,
        givenOn: todayISO(),
        occasionId: null,
        price: item.price,
        currency: item.price === null ? null : list.currency,
        rating: null,
        reaction: '',
        sourceListItemId: item.id,
      });
      setNotice(format(t.lists.givenSaved, { title: item.title }));
      // Puan ve tepki eklemek için hediye kaydını aç
      router.push({ pathname: '/people/[id]/gifts/[giftId]', params: { id: list.personId!, giftId: gift.id } });
    });
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await giftLists.remove(listId);
      router.replace('/lists');
    } catch {
      setError(t.common.genericError);
      setDeleting(false);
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
        <FormError message={t.lists.notFound} />
      </Screen>
    );
  }

  const { list, items, person, given } = data;
  const money = (n: number) => formatMoney(n, list.currency, language);
  const summary = budgetSummary(items, list.budget);
  const givenItemIds = new Set(given.map((g) => g.sourceListItemId).filter(Boolean));

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={back} />
      <Title>{list.title}</Title>
      {person ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/people/[id]', params: { id: person.id } })}>
          <Text style={styles.person}>{person.name} ›</Text>
        </Pressable>
      ) : (
        <Text style={styles.personMuted}>{t.lists.general}</Text>
      )}

      <Card>
        <View style={styles.summary}>
          <Stat label={t.lists.total} value={money(summary.total)} />
          <Stat label={t.lists.purchased} value={money(summary.purchased)} />
          {summary.remaining !== null && (
            <Stat
              label={t.lists.remaining}
              value={money(Math.max(summary.remaining, 0))}
              warn={summary.overBudget}
            />
          )}
        </View>
        {summary.overBudget && summary.remaining !== null ? (
          <Text style={styles.over}>{format(t.lists.overBudget, { amount: money(-summary.remaining) })}</Text>
        ) : null}
      </Card>

      {notice ? <Notice message={notice} /> : null}
      <FormError message={error} />

      <SectionHeader title={t.lists.items} />
      <Card>
        {items.length === 0 ? <MutedText>{t.lists.itemsEmpty}</MutedText> : null}
        {items.map((item) => {
          const recorded = givenItemIds.has(item.id);
          return (
            <View key={item.id} style={styles.item}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.isPurchased }}
                accessibilityLabel={`${item.isPurchased ? t.lists.markNotPurchased : t.lists.markPurchased}: ${item.title}`}
                hitSlop={8}
                onPress={() => run(() => giftLists.setPurchased(item.id, !item.isPurchased))}
                style={[styles.check, item.isPurchased && styles.checkOn]}>
                {item.isPurchased ? <Text style={styles.checkMark}>✓</Text> : null}
              </Pressable>
              <View style={styles.flex}>
                <Text style={[styles.itemTitle, item.isPurchased && styles.itemDone]}>{item.title}</Text>
                {item.url ? (
                  <Text style={styles.itemMeta} numberOfLines={1}>
                    {item.url}
                  </Text>
                ) : null}
                <View style={styles.itemActions}>
                  {item.isPurchased && list.personId ? (
                    recorded ? (
                      <Text style={styles.recorded}>✓ {t.lists.givenRecorded}</Text>
                    ) : (
                      <Pressable accessibilityRole="button" hitSlop={6} onPress={() => markGiven(item, list)}>
                        <Text style={styles.action}>{t.lists.markGiven}</Text>
                      </Pressable>
                    )
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t.lists.removeItem}: ${item.title}`}
                    hitSlop={6}
                    onPress={() => run(() => giftLists.removeItem(item.id))}>
                    <Text style={styles.remove}>{t.lists.removeItem}</Text>
                  </Pressable>
                </View>
              </View>
              {item.price !== null ? <Text style={styles.price}>{money(item.price)}</Text> : null}
            </View>
          );
        })}
        {items.some((i) => i.isPurchased) && !list.personId ? <MutedText>{t.lists.needsPerson}</MutedText> : null}

        <TextField label="" placeholder={t.lists.itemPlaceholder} accessibilityLabel={t.lists.itemPlaceholder} value={title} onChangeText={setTitle} maxLength={200} />
        <TextField
          label=""
          placeholder={`${t.lists.itemPrice} (${list.currency})`}
          accessibilityLabel={t.lists.itemPrice}
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          maxLength={16}
        />
        <TextField
          label=""
          placeholder={t.lists.itemLink}
          accessibilityLabel={t.lists.itemLink}
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          keyboardType="url"
          maxLength={500}
          error={itemError}
        />
        <Button label={t.lists.addItem} variant="secondary" onPress={addItem} />
      </Card>

      <View style={styles.actions}>
        <Button
          label={t.common.edit}
          variant="secondary"
          onPress={() => router.push({ pathname: '/lists/[listId]/edit', params: { listId } })}
        />
        <DeleteSection
          confirmText={t.lists.deleteConfirm}
          open={confirm}
          onOpen={() => setConfirm(true)}
          onCancel={() => setConfirm(false)}
          onConfirm={remove}
          loading={deleting}
        />
      </View>
    </Screen>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, warn && styles.warn]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  person: { fontSize: 15, color: Brand.gold, fontWeight: '600' },
  personMuted: { fontSize: 14, color: Brand.inkSoft, letterSpacing: 1.2, textTransform: 'uppercase' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' },
  stat: { minWidth: 90, gap: 2 },
  statLabel: { fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: Brand.inkSoft },
  statValue: { fontSize: 18, fontWeight: '600', color: Brand.ink },
  warn: { color: '#9A4F4F' },
  over: { fontSize: 13, color: '#9A4F4F' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 6 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Brand.champagneDeep,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkOn: { backgroundColor: Brand.champagne, borderColor: Brand.champagne },
  checkMark: { fontSize: 15, fontWeight: '700', color: Brand.ink },
  itemTitle: { fontSize: 15, color: Brand.ink, lineHeight: 22 },
  itemDone: { color: Brand.inkSoft, textDecorationLine: 'line-through' },
  itemMeta: { fontSize: 12, color: Brand.inkSoft },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4 },
  action: { fontSize: 13, color: Brand.gold, fontWeight: '600' },
  recorded: { fontSize: 13, color: Brand.inkSoft },
  remove: { fontSize: 13, color: '#9A4F4F' },
  price: { fontSize: 14, fontWeight: '600', color: Brand.ink },
  actions: { gap: 8, marginTop: 16 },
});
