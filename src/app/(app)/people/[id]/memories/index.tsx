import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { RowCard, RowList } from '@/components/gm/rows';
import { BackLink, Button, Loading, MutedText, Screen, Title } from '@/components/gm/ui';
import type { Memory } from '@/data/types';
import { formatDisplayDate } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function MemoriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { memories } = useAuthedSession();
  const [items, setItems] = useState<Memory[] | undefined>(undefined);
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useFocusEffect(
    useCallback(() => {
      memories
        .listForPerson(id)
        .then(setItems)
        .catch(() => setItems([]));
    }, [memories, id]),
  );

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={back} />
      <Title>{t.memories.title}</Title>
      <Button label={t.memories.add} onPress={() => router.push({ pathname: '/people/[id]/memories/new', params: { id } })} />
      {items === undefined ? (
        <Loading />
      ) : items.length === 0 ? (
        <MutedText>{t.memories.empty}</MutedText>
      ) : (
        <RowList>
          {items.map((m) => (
            <RowCard
              key={m.id}
              title={m.body}
              subtitle={m.happenedOn ? formatDisplayDate(m.happenedOn) : null}
              onPress={() =>
                router.push({ pathname: '/people/[id]/memories/[memoryId]', params: { id, memoryId: m.id } })
              }
            />
          ))}
        </RowList>
      )}
    </Screen>
  );
}
