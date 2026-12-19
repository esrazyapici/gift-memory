import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { PersonForm } from '@/components/gm/person-form';
import { BackLink, FormError, Loading, Screen, Title } from '@/components/gm/ui';
import type { Person } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function EditPersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { people } = useAuthedSession();
  const [person, setPerson] = useState<Person | null | undefined>(undefined);
  const close = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } });

  useEffect(() => {
    people.get(id).then(setPerson).catch(() => setPerson(null));
  }, [people, id]);

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.people.editTitle}</Title>
      {person === undefined ? (
        <Loading />
      ) : person === null ? (
        <FormError message={t.people.notFound} />
      ) : (
        <PersonForm
          initial={person}
          submitLabel={t.common.save}
          onCancel={close}
          onSubmit={async (input) => {
            await people.update(person.id, input);
            close();
          }}
        />
      )}
    </Screen>
  );
}
