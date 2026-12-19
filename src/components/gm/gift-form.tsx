import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import { CURRENCIES, type GiftGiven, type GiftGivenInput, type Occasion } from '@/data/types';
import { formatDisplayDate, parseDisplayDate } from '@/data/validation';
import { defaultCurrency, parsePrice, priceToInput } from '@/domain/money';
import { useLanguage } from '@/i18n/language-context';

import { occasionName } from './labels';
import { Button, ChipGroup, FormError, TextField } from './ui';

type Props = {
  personId: string;
  occasions: Occasion[];
  initial?: GiftGiven;
  submitLabel: string;
  onSubmit: (input: GiftGivenInput) => Promise<void>;
  onCancel: () => void;
};

const NONE = '__none__';

export function GiftForm({ personId, occasions, initial, submitLabel, onSubmit, onCancel }: Props) {
  const { t, language } = useLanguage();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(formatDisplayDate(initial?.givenOn ?? null));
  const [occasionId, setOccasionId] = useState<string>(initial?.occasionId ?? NONE);
  const [price, setPrice] = useState(priceToInput(initial?.price ?? null, language));
  const [currency, setCurrency] = useState<string>(initial?.currency ?? defaultCurrency(language));
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [reaction, setReaction] = useState(initial?.reaction ?? '');
  const [errors, setErrors] = useState<{ title?: string; date?: string; price?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const givenOn = parseDisplayDate(date);
    const amount = parsePrice(price);
    const next: typeof errors = {};
    if (!title.trim()) next.title = t.gifts.nameRequired;
    if (givenOn === undefined) next.date = t.gifts.dateInvalid;
    if (amount === undefined) next.price = t.gifts.priceInvalid;
    setErrors(next);
    if (Object.keys(next).length || givenOn === undefined || amount === undefined) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({
        personId,
        title: title.trim(),
        givenOn,
        occasionId: occasionId === NONE ? null : occasionId,
        price: amount,
        currency: amount === null ? null : currency,
        rating,
        reaction: reaction.trim(),
        sourceListItemId: initial?.sourceListItemId ?? null,
      });
    } catch {
      setFormError(t.common.genericError);
      setSaving(false);
    }
  };

  // Silinmiş bir özel güne bağlı eski kayıtta seçim "Belirtme"ye düşer
  const occasionOptions = [
    { value: NONE, label: t.gifts.noOccasion },
    ...occasions.map((o) => ({ value: o.id, label: occasionName(t, o) })),
  ];

  return (
    <View style={styles.form}>
      <FormError message={formError} />
      <TextField
        label={t.gifts.name}
        placeholder={t.gifts.namePlaceholder}
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        maxLength={200}
      />
      <TextField
        label={t.gifts.date}
        placeholder={t.occasions.datePlaceholder}
        value={date}
        onChangeText={setDate}
        error={errors.date}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      {occasions.length > 0 && (
        <ChipGroup
          label={t.gifts.occasion}
          value={occasionOptions.some((o) => o.value === occasionId) ? occasionId : NONE}
          onChange={setOccasionId}
          options={occasionOptions}
        />
      )}
      <TextField
        label={t.gifts.price}
        placeholder="0"
        value={price}
        onChangeText={setPrice}
        error={errors.price}
        keyboardType="decimal-pad"
        maxLength={16}
      />
      <ChipGroup
        label={t.gifts.currency}
        value={currency}
        onChange={setCurrency}
        options={CURRENCIES.map((c) => ({ value: c as string, label: c }))}
      />
      <RatingInput label={t.gifts.rating} value={rating} onChange={setRating} labels={t.gifts.ratingLabels} clearLabel={t.gifts.clearRating} />
      <TextField
        label={t.gifts.reaction}
        placeholder={t.gifts.reactionPlaceholder}
        value={reaction}
        onChangeText={setReaction}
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

function RatingInput({
  label,
  value,
  onChange,
  labels,
  clearLabel,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  labels: string[];
  clearLabel: string;
}) {
  return (
    <View style={styles.rating}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => {
          const filled = value !== null && n <= value;
          return (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === n }}
              accessibilityLabel={`${n}/5 — ${labels[n - 1]}`}
              hitSlop={6}
              onPress={() => onChange(n)}
              style={({ pressed }) => [styles.star, pressed && styles.pressed]}>
              <Text style={[styles.starText, filled && styles.starFilled]}>{filled ? '★' : '☆'}</Text>
            </Pressable>
          );
        })}
      </View>
      {value !== null ? (
        <View style={styles.ratingRow}>
          <Text style={styles.ratingText}>{labels[value - 1]}</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChange(null)}>
            <Text style={styles.clear}>{clearLabel}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18 },
  actions: { gap: 6, marginTop: 8 },
  rating: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.inkSoft },
  stars: { flexDirection: 'row', gap: 6 },
  star: { padding: 2 },
  starText: { fontSize: 32, color: Brand.champagne },
  starFilled: { color: Brand.champagneDeep },
  pressed: { opacity: 0.7 },
  ratingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ratingText: { fontSize: 14, color: Brand.ink, fontStyle: 'italic' },
  clear: { fontSize: 13, color: Brand.gold, fontWeight: '600' },
});
