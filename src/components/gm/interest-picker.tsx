import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { INTEREST_KEYS, addInterest, isPresetInterest, normalizeCustomInterest } from '@/domain/interests';
import { useLanguage } from '@/i18n/language-context';

import { interestLabel } from './labels';
import { Button, MultiChipGroup, TextField } from './ui';

/** Hazır kategorilerden çoklu seçim + kullanıcı tanımlı ilgi alanı ekleme. */
export function InterestPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useLanguage();
  const [custom, setCustom] = useState('');
  const customValues = value.filter((v) => !isPresetInterest(v));

  const add = () => {
    const normalized = normalizeCustomInterest(custom);
    if (!normalized) return;
    // Hazır bir kategorinin adını yazdıysa o kategoriyi seç
    const preset = INTEREST_KEYS.find((k) => t.interests[k].toLocaleLowerCase() === normalized.toLocaleLowerCase());
    onChange(addInterest(value, preset ?? normalized));
    setCustom('');
  };

  return (
    <View style={styles.wrap}>
      <MultiChipGroup
        label={t.people.interests}
        hint={t.people.interestsHint}
        value={value}
        onChange={onChange}
        options={[
          ...INTEREST_KEYS.map((k) => ({ value: k as string, label: t.interests[k] })),
          ...customValues.map((v) => ({ value: v, label: interestLabel(t, v) })),
        ]}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label=""
            placeholder={t.people.customInterestPlaceholder}
            value={custom}
            onChangeText={setCustom}
            onSubmitEditing={add}
            maxLength={40}
            accessibilityLabel={t.people.customInterestPlaceholder}
          />
        </View>
        <View style={styles.addButton}>
          <Button label={t.people.addInterest} variant="secondary" onPress={add} disabled={!custom.trim()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  flex: { flex: 1 },
  addButton: { width: 96 },
});
