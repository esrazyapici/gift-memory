import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CURRENCIES, type GiftList, type GiftListInput, type Person } from '@/data/types';
import { defaultCurrency, parsePrice, priceToInput } from '@/domain/money';
import { useLanguage } from '@/i18n/language-context';

import { Button, ChipGroup, FormError, TextField } from './ui';

type Props = {
  people: Person[];
  initial?: GiftList;
  initialPersonId?: string | null;
  submitLabel: string;
  onSubmit: (input: GiftListInput) => Promise<void>;
  onCancel: () => void;
};

const GENERAL = '__general__';

export function ListForm({ people, initial, initialPersonId, submitLabel, onSubmit, onCancel }: Props) {
  const { t, language } = useLanguage();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [personId, setPersonId] = useState<string>(initial?.personId ?? initialPersonId ?? GENERAL);
  const [budget, setBudget] = useState(priceToInput(initial?.budget ?? null, language));
  const [currency, setCurrency] = useState<string>(initial?.currency ?? defaultCurrency(language));
  const [errors, setErrors] = useState<{ title?: string; budget?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const amount = parsePrice(budget);
    const next: typeof errors = {};
    if (!title.trim()) next.title = t.lists.nameRequired;
    if (amount === undefined) next.budget = t.lists.budgetInvalid;
    setErrors(next);
    if (Object.keys(next).length || amount === undefined) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({ title: title.trim(), personId: personId === GENERAL ? null : personId, budget: amount, currency });
    } catch {
      setFormError(t.common.genericError);
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormError message={formError} />
      <TextField
        label={t.lists.name}
        placeholder={t.lists.namePlaceholder}
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        maxLength={120}
      />
      <ChipGroup
        label={t.lists.person}
        value={personId}
        onChange={setPersonId}
        options={[{ value: GENERAL, label: t.lists.general }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
      />
      <TextField
        label={t.lists.budget}
        placeholder="0"
        value={budget}
        onChangeText={setBudget}
        error={errors.budget}
        keyboardType="decimal-pad"
        maxLength={16}
      />
      <ChipGroup
        label={t.gifts.currency}
        value={currency}
        onChange={setCurrency}
        options={CURRENCIES.map((c) => ({ value: c as string, label: c }))}
      />
      <View style={styles.actions}>
        <Button label={submitLabel} onPress={submit} loading={saving} />
        <Button label={t.common.cancel} variant="ghost" onPress={onCancel} disabled={saving} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18 },
  actions: { gap: 6, marginTop: 8 },
});
