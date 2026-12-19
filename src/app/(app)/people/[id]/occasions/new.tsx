import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { OccasionForm } from '@/components/gm/occasion-form';
import { BackLink, Loading, Screen, Title } from '@/components/gm/ui';
import { DEFAULT_REMINDER_DAYS } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function NewOccasionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { occasions, notifications } = useAuthedSession();
  const [defaults, setDefaults] = useState<number[] | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useEffect(() => {
    notifications
      .getSettings()
      .then((s) => setDefaults(s.defaultReminderDays))
      .catch(() => setDefaults(DEFAULT_REMINDER_DAYS));
  }, [notifications]);

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.occasions.newTitle}</Title>
      {defaults === null ? (
        <Loading />
      ) : (
        <OccasionForm
          personId={id}
          defaultReminderDays={defaults}
          submitLabel={t.common.save}
          onCancel={close}
          onSubmit={async (input) => {
            await occasions.create(input);
            close();
          }}
        />
      )}
    </Screen>
  );
}
