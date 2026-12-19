import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { ListForm } from '@/components/gm/list-form';
import { BackLink, FormError, Loading, Screen, Title } from '@/components/gm/ui';
import type { GiftList, Person } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function EditListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { t } = useLanguage();
  const { giftLists, people } = useAuthedSession();
  const [data, setData] = useState<{ list: GiftList; people: Person[] } | null | undefined>(undefined);
  const close = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/lists/[listId]', params: { listId } });

  useEffect(() => {
    Promise.all([giftLists.get(listId), people.list()])
      .then(([list, ppl]) => setData(list ? { list, people: ppl } : null))
      .catch(() => setData(null));
  }, [giftLists, people, listId]);

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.lists.editTitle}</Title>
      {data === undefined ? (
        <Loading />
      ) : data === null ? (
        <FormError message={t.lists.notFound} />
      ) : (
        <ListForm
          people={data.people}
          initial={data.list}
          submitLabel={t.common.save}
          onCancel={close}
          onSubmit={async (input) => {
            await giftLists.update(listId, input);
            close();
          }}
        />
      )}
    </Screen>
  );
}
