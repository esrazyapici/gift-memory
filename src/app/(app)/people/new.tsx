import { router } from 'expo-router';

import { PersonForm } from '@/components/gm/person-form';
import { BackLink, Screen, Title } from '@/components/gm/ui';
import { DEFAULT_REMINDER_DAYS } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function NewPersonScreen() {
  const { t } = useLanguage();
  const { people, occasions, notifications } = useAuthedSession();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.people.newTitle}</Title>
      <PersonForm
        submitLabel={t.common.save}
        onCancel={close}
        onSubmit={async (input, birthday) => {
          const person = await people.create(input);
          if (birthday) {
            const settings = await notifications.getSettings().catch(() => null);
            await occasions.create({
              personId: person.id,
              kind: 'birthday',
              title: null,
              date: birthday,
              description: '',
              recurrence: 'yearly',
              reminderDays: settings?.defaultReminderDays ?? DEFAULT_REMINDER_DAYS,
            });
          }
          router.replace({ pathname: '/people/[id]', params: { id: person.id } });
        }}
      />
    </Screen>
  );
}
