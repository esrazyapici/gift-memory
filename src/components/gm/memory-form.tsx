import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Memory, MemoryInput } from '@/data/types';
import { formatDisplayDate, parseDisplayDate } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';

import { Button, FormError, TextField } from './ui';

type Props = {
  personId: string;
  initial?: Memory;
  submitLabel: string;
  onSubmit: (input: MemoryInput) => Promise<void>;
  onCancel: () => void;
};

export function MemoryForm({ personId, initial, submitLabel, onSubmit, onCancel }: Props) {
  const { t } = useLanguage();
  const [body, setBody] = useState(initial?.body ?? '');
  const [date, setDate] = useState(formatDisplayDate(initial?.happenedOn ?? null));
  const [errors, setErrors] = useState<{ body?: string; date?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const happenedOn = parseDisplayDate(date);
    const next: typeof errors = {};
    if (!body.trim()) next.body = t.memories.bodyRequired;
    if (happenedOn === undefined) next.date = t.memories.dateInvalid;
    setErrors(next);
    if (Object.keys(next).length || happenedOn === undefined) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({ personId, body: body.trim(), happenedOn });
    } catch {
      setFormError(t.common.genericError);
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormError message={formError} />
      <TextField
        label={t.memories.body}
        placeholder={t.memories.bodyPlaceholder}
        value={body}
        onChangeText={setBody}
        error={errors.body}
        multiline
        maxLength={4000}
      />
      <TextField
        label={t.memories.date}
        placeholder={t.occasions.datePlaceholder}
        value={date}
        onChangeText={setDate}
        error={errors.date}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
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
