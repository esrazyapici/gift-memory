import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { GiftForm } from '@/components/gm/gift-form';
import { DeleteSection } from '@/components/gm/rows';
import { BackLink, FormError, Loading, Screen, Title } from '@/components/gm/ui';
import type { GiftGiven, Occasion } from '@/data/types';
import { useLanguage } from '@/i18n/language-context';
import { useAuthedSession } from '@/providers/session-provider';

export default function EditGiftScreen() {
  const { id, giftId } = useLocalSearchParams<{ id: string; giftId: string }>();
  const { t } = useLanguage();
  const { gifts, occasions } = useAuthedSession();
  const [data, setData] = useState<{ gift: GiftGiven; occasions: Occasion[] } | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/people/[id]', params: { id } }));

  useEffect(() => {
    Promise.all([gifts.get(giftId), occasions.listForPerson(id)])
      .then(([gift, o]) => setData(gift && gift.personId === id ? { gift, occasions: o } : null))
      .catch(() => setData(null));
  }, [gifts, occasions, giftId, id]);

  const remove = async () => {
    setDeleting(true);
    try {
      await gifts.remove(giftId);
      close();
    } catch {
      setError(t.common.genericError);
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <BackLink label={t.common.back} onPress={close} />
      <Title>{t.gifts.editTitle}</Title>
      {data === undefined ? (
        <Loading />
      ) : data === null ? (
        <FormError message={t.gifts.notFound} />
      ) : (
        <>
          <GiftForm
            personId={id}
            occasions={data.occasions}
            initial={data.gift}
            submitLabel={t.common.save}
            onCancel={close}
            onSubmit={async (input) => {
              await gifts.update(data.gift.id, input);
              close();
            }}
          />
          <FormError message={error} />
          <DeleteSection
            confirmText={t.gifts.deleteConfirm}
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
