import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { GiftForm } from '@/components/gm/gift-form';
import { BackLink, Loading, Screen, Title } from '@/components/gm/ui';
import type { Occasion } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function NewGiftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { gifts, occasions } = useAuthedSession();
  const [personOccasions, setPersonOccasions] = useState<Occasion[] | undefined>(undefined);
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useEffect(() => {
    occasions
      .listForPerson(id)
      .then(setPersonOccasions)
      .catch(() => setPersonOccasions([]));
  }, [occasions, id]);

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.gifts.newTitle}</Title>
      {personOccasions === undefined ? (
        <Loading />
      ) : (
        <GiftForm
          personId={id}
          occasions={personOccasions}
          submitLabel={t.common.save}
          onCancel={close}
          onSubmit={async (input) => {
            await gifts.create(input);
            close();
          }}
        />
      )}
    </Screen>
  );
}
