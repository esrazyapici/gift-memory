import { router, useLocalSearchParams } from 'expo-router';

import { MemoryForm } from '@/components/gm/memory-form';
import { BackLink, Screen, Title } from '@/components/gm/ui';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function NewMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { memories } = useAuthedSession();
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.memories.newTitle}</Title>
      <MemoryForm
        personId={id}
        submitLabel={t.common.save}
        onCancel={close}
        onSubmit={async (input) => {
          await memories.create(input);
          close();
        }}
      />
    </Screen>
  );
}
