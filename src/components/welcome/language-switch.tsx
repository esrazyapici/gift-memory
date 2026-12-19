import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import { useLanguage } from '@/i18n/language-context';
import type { Language } from '@/i18n/translations';

const OPTIONS: { value: Language; label: string }[] = [
  { value: 'tr', label: 'TR' },
  { value: 'en', label: 'EN' },
];

/** Türkçe / İngilizce arasında geçiş yapan zarif segment kontrolü. */
export function LanguageSwitch() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <View style={styles.container} accessibilityRole="radiogroup" accessibilityLabel={t.welcome.languageLabel}>
      {OPTIONS.map((option) => {
        const selected = option.value === language;
        return (
          <Pressable
            key={option.value}
            onPress={() => setLanguage(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.option,
              selected && styles.optionSelected,
              pressed && !selected && styles.pressed,
            ]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.ivory,
  },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  optionSelected: {
    backgroundColor: Brand.champagne,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: '600',
    color: Brand.inkSoft,
  },
  labelSelected: {
    color: Brand.ink,
  },
});
