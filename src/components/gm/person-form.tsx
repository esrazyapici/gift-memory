import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RELATIONSHIPS, type Person, type PersonInput, type Relationship } from '@/data/types';
import { parseDisplayDate } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';

import { InterestPicker } from './interest-picker';
import { Button, ChipGroup, FormError, TextField } from './ui';

type Props = {
  initial?: Person;
  submitLabel: string;
  /** birthday yalnızca yeni kişi oluştururken gelir; özel gün olarak kaydedilir. */
  onSubmit: (input: PersonInput, birthday: string | null) => Promise<void>;
  onCancel: () => void;
};

export function PersonForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const { t } = useLanguage();
  const isNew = !initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [relationship, setRelationship] = useState<Relationship>(initial?.relationship ?? 'friend');
  const [birthday, setBirthday] = useState('');
  const [interests, setInterests] = useState<string[]>(initial?.interests ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<{ name?: string; birthday?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const parsedBirthday = isNew ? parseDisplayDate(birthday) : null;
    const next: typeof errors = {};
    if (!name.trim()) next.name = t.people.errors.nameRequired;
    if (parsedBirthday === undefined) next.birthday = t.people.errors.birthdayInvalid;
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({ name: name.trim(), relationship, interests, notes: notes.trim() }, parsedBirthday ?? null);
    } catch {
      setFormError(t.common.genericError);
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormError message={formError} />
      <TextField
        label={t.people.name}
        placeholder={t.people.namePlaceholder}
        value={name}
        onChangeText={setName}
        error={errors.name}
        maxLength={80}
      />
      <ChipGroup
        label={t.people.relationship}
        value={relationship}
        onChange={setRelationship}
        options={RELATIONSHIPS.map((r) => ({ value: r, label: t.people.relationships[r] }))}
      />
      {isNew && (
        <TextField
          label={t.people.birthday}
          placeholder={t.people.birthdayPlaceholder}
          hint={t.people.birthdayHint}
          value={birthday}
          onChangeText={setBirthday}
          error={errors.birthday}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
      )}
      <InterestPicker value={interests} onChange={setInterests} />
      <TextField
        label={t.people.notes}
        placeholder={t.people.notesPlaceholder}
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={2000}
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
