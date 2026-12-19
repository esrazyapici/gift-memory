import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { ListForm } from '@/components/gm/list-form';
import { BackLink, Loading, Screen, Title } from '@/components/gm/ui';
import type { Person } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function NewListScreen() {
  const { personId } = useLocalSearchParams<{ personId?: string }>();
  const { t } = useLanguage();
  const { giftLists, people } = useAuthedSession();
  const [ppl, setPpl] = useState<Person[] | undefined>(undefined);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/lists'));

  useEffect(() => {
    people
      .list()
      .then(setPpl)
      .catch(() => setPpl([]));
  }, [people]);

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.lists.newTitle}</Title>
      {ppl === undefined ? (
        <Loading />
      ) : (
        <ListForm
          people={ppl}
          initialPersonId={ppl.some((p) => p.id === personId) ? personId : null}
          submitLabel={t.lists.add}
          onCancel={close}
          onSubmit={async (input) => {
            const list = await giftLists.create(input);
            router.replace({ pathname: '/lists/[listId]', params: { listId: list.id } });
          }}
        />
      )}
    </Screen>
  );
}
