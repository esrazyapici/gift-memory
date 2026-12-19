import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { RowCard, RowList } from '@/components/gm/rows';
import { BackLink, Button, FormError, Loading, MutedText, Screen, Title } from '@/components/gm/ui';
import type { GiftList, GiftListItem, Person } from '@/data/types';
import { budgetSummary, formatMoney } from '@/domain/money';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';
import { useAuthedSession } from '@/providers/session-provider';

type Row = { list: GiftList; items: GiftListItem[] };

export default function ListsScreen() {
  const { t, language } = useLanguage();
  const { giftLists, people } = useAuthedSession();
  const [rows, setRows] = useState<Row[] | undefined>(undefined);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [lists, ppl] = await Promise.all([giftLists.list(), people.list()]);
          setNames(new Map(ppl.map((p: Person) => [p.id, p.name])));
          setRows(await Promise.all(lists.map(async (list) => ({ list, items: await giftLists.items(list.id) }))));
        } catch {
          setError(true);
          setRows([]);
        }
      })();
    }, [giftLists, people]),
  );

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={back} />
      <Title>{t.lists.title}</Title>
      <Button label={t.lists.add} onPress={() => router.push('/lists/new')} />
      {error && <FormError message={t.common.genericError} />}
      {rows === undefined ? (
        <Loading />
      ) : rows.length === 0 ? (
        <MutedText>{t.lists.empty}</MutedText>
      ) : (
        <RowList>
          {rows.map(({ list, items }) => (
            <ListRowCard key={list.id} list={list} items={items} personName={list.personId ? names.get(list.personId) : undefined} />
          ))}
        </RowList>
      )}
    </Screen>
  );

  function ListRowCard({ list, items, personName }: { list: GiftList; items: GiftListItem[]; personName?: string }) {
    const summary = budgetSummary(items, list.budget);
    const purchased = items.filter((i) => i.isPurchased).length;
    return (
      <RowCard
        title={list.title}
        subtitle={`${personName ?? t.lists.general} · ${
          items.length ? format(t.lists.purchasedCount, { purchased, count: items.length }) : format(t.lists.itemCount, { count: 0 })
        }`}
        meta={
          list.budget !== null
            ? `${formatMoney(summary.total, list.currency, language)} / ${formatMoney(list.budget, list.currency, language)}${
                summary.overBudget ? ` · ${t.lists.overBudgetShort}` : ''
              }`
            : summary.total
              ? formatMoney(summary.total, list.currency, language)
              : null
        }
        right="›"
        onPress={() => router.push({ pathname: '/lists/[listId]', params: { listId: list.id } })}
      />
    );
  }
}
