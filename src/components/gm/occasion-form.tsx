import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  OCCASION_KINDS,
  RECURRENCES,
  REMINDER_DAY_OPTIONS,
  type Occasion,
  type OccasionInput,
  type OccasionKind,
  type Recurrence,
} from '@/data/types';
import { formatDisplayDate, parseDisplayDate } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';

import { reminderLabel } from './labels';
import { Button, ChipGroup, FormError, MultiChipGroup, TextField } from './ui';

type Props = {
  personId: string;
  initial?: Occasion;
  defaultReminderDays: number[];
  submitLabel: string;
  onSubmit: (input: OccasionInput) => Promise<void>;
  onCancel: () => void;
};

export function OccasionForm({ personId, initial, defaultReminderDays, submitLabel, onSubmit, onCancel }: Props) {
  const { t } = useLanguage();
  const [kind, setKind] = useState<OccasionKind>(initial?.kind ?? 'birthday');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(formatDisplayDate(initial?.date ?? null));
  const [description, setDescription] = useState(initial?.description ?? '');
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? 'yearly');
  const [reminderDays, setReminderDays] = useState<number[]>(initial?.reminderDays ?? defaultReminderDays);
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const parsed = parseDisplayDate(date, { allowFuture: true });
    const next: typeof errors = {};
    if (kind === 'custom' && !title.trim()) next.title = t.occasions.errors.titleRequired;
    if (!parsed) next.date = t.occasions.errors.dateInvalid;
    setErrors(next);
    if (Object.keys(next).length || !parsed) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({
        personId,
        kind,
        title: title.trim() || null,
        date: parsed,
        description: description.trim(),
        recurrence,
        reminderDays: [...reminderDays].sort((a, b) => b - a),
      });
    } catch {
      setFormError(t.common.genericError);
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormError message={formError} />
      <ChipGroup
        label={t.occasions.kind}
        value={kind}
        onChange={setKind}
        options={OCCASION_KINDS.map((k) => ({ value: k, label: t.occasions.kinds[k] }))}
      />
      <TextField
        label={t.occasions.name}
        placeholder={kind === 'custom' ? t.occasions.namePlaceholder : t.occasions.kinds[kind]}
        hint={kind === 'custom' ? undefined : format(t.occasions.nameOptionalHint, { kind: t.occasions.kinds[kind] })}
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        maxLength={120}
      />
      <TextField
        label={t.occasions.date}
        placeholder={t.occasions.datePlaceholder}
        value={date}
        onChangeText={setDate}
        error={errors.date}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <ChipGroup
        label={t.occasions.recurrence}
        value={recurrence}
        onChange={setRecurrence}
        options={RECURRENCES.map((r) => ({ value: r, label: t.occasions.recurrences[r] }))}
      />
      <MultiChipGroup
        label={t.occasions.reminders}
        hint={t.occasions.remindersHint}
        value={reminderDays}
        onChange={setReminderDays}
        options={REMINDER_DAY_OPTIONS.map((d) => ({ value: d as number, label: reminderLabel(t, d) }))}
      />
      <TextField
        label={t.occasions.description}
        placeholder={t.occasions.descriptionPlaceholder}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={1000}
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
