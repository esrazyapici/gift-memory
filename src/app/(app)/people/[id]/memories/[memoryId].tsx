import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { MemoryForm } from '@/components/gm/memory-form';
import { DeleteSection } from '@/components/gm/rows';
import { BackLink, FormError, Loading, Screen, Title } from '@/components/gm/ui';
import type { Memory } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function EditMemoryScreen() {
  const { id, memoryId } = useLocalSearchParams<{ id: string; memoryId: string }>();
  const { t } = useLanguage();
  const { memories } = useAuthedSession();
  const [memory, setMemory] = useState<Memory | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useEffect(() => {
    memories
      .get(memoryId)
      .then((m) => setMemory(m && m.personId === id ? m : null))
      .catch(() => setMemory(null));
  }, [memories, memoryId, id]);

  const remove = async () => {
    setDeleting(true);
    try {
      await memories.remove(memoryId);
      close();
    } catch {
      setError(t.common.genericError);
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.memories.editTitle}</Title>
      {memory === undefined ? (
        <Loading />
      ) : memory === null ? (
        <FormError message={t.memories.notFound} />
      ) : (
        <>
          <MemoryForm
            personId={id}
            initial={memory}
            submitLabel={t.common.save}
            onCancel={close}
            onSubmit={async (input) => {
              await memories.update(memory.id, input);
              close();
            }}
          />
          <FormError message={error} />
          <DeleteSection
            confirmText={t.memories.deleteConfirm}
            open={confirm}
            onOpen={() => setConfirm(true)}
            onCancel={() => setConfirm(false)}
            onConfirm={remove}
            loading={deleting}
          />
        </>
      )}
    </Screen>
  );
}
