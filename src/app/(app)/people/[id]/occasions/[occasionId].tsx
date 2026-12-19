import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OccasionForm } from '@/components/gm/occasion-form';
import { BackLink, Button, FormError, Loading, Screen, Title } from '@/components/gm/ui';
import type { Occasion } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function EditOccasionScreen() {
  const { id, occasionId } = useLocalSearchParams<{ id: string; occasionId: string }>();
  const { t } = useLanguage();
  const { occasions } = useAuthedSession();
  const [occasion, setOccasion] = useState<Occasion | null | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useEffect(() => {
    occasions
      .get(occasionId)
      .then((o) => setOccasion(o && o.personId === id ? o : null))
      .catch(() => setOccasion(null));
  }, [occasions, occasionId, id]);

  const remove = async () => {
    setDeleting(true);
    try {
      await occasions.remove(occasionId);
      close();
    } catch {
      setError(t.common.genericError);
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.occasions.editTitle}</Title>
      {occasion === undefined ? (
        <Loading />
      ) : occasion === null ? (
        <FormError message={t.occasions.notFound} />
      ) : (
        <>
          <OccasionForm
            personId={id}
            initial={occasion}
            defaultReminderDays={occasion.reminderDays}
            submitLabel={t.common.save}
            onCancel={close}
            onSubmit={async (input) => {
              await occasions.update(occasion.id, input);
              close();
            }}
          />
          <FormError message={error} />
          {confirmDelete ? (
            <View style={styles.confirm}>
              <Text style={styles.confirmText}>{t.occasions.deleteConfirm}</Text>
              <Button label={t.common.delete} variant="danger" onPress={remove} loading={deleting} />
              <Button label={t.common.cancel} variant="ghost" onPress={() => setConfirmDelete(false)} />
            </View>
          ) : (
            <Button label={t.common.delete} variant="ghost" onPress={() => setConfirmDelete(true)} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: '#F6E7E2' },
  confirmText: { fontSize: 14, lineHeight: 20, color: '#8A4A40', textAlign: 'center' },
});
