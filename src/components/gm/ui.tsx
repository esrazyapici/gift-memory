import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, Fonts } from '@/constants/theme';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useLanguage } from '@/i18n/language-context';

/** Krem zeminli, klavye dostu, ortalanmış ekran iskeleti. */
export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const body = <View style={styles.screenContent}>{children}</View>;
  return (
    <View style={styles.screenRoot}>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right', 'bottom']}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {scroll ? (
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {body}
            </ScrollView>
          ) : (
            <View style={[styles.flex, styles.scroll]}>{body}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled }: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? Brand.ivory : Brand.ink} />
      ) : (
        <Text style={[styles.buttonLabel, styles[`label_${variant}`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
};

export function TextField({ label, error, hint, style, multiline, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={Brand.champagneDeep}
        multiline={multiline}
        accessibilityLabel={label}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          focused && styles.inputFocused,
          !!error && styles.inputError,
          style,
        ]}
      />
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked: selected, selected }}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Çoklu seçim: seçili değerler dizisi. */
export function MultiChipGroup<T extends string | number>({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label?: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={styles.chips}>
        {options.map((o) => {
          const selected = value.includes(o.value);
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(selected ? value.filter((v) => v !== o.value) : [...value, o.value])}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={o.label}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                {selected ? '✓ ' : ''}
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {hint ? <Text style={styles.hintText}>{hint}</Text> : null}
    </View>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.sectionAction}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function MutedText({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.formError} accessibilityLiveRegion="assertive">
      <Text style={styles.formErrorText}>{message}</Text>
    </View>
  );
}

export function Notice({ message }: { message: string }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

/** Supabase bağlı değilken açıkça "Demo modu" uyarısı gösterir. */
export function DemoBadge() {
  const { t } = useLanguage();
  if (isSupabaseConfigured) return null;
  return (
    <View style={styles.demo} accessibilityRole="text">
      <Text style={styles.demoTitle}>{t.common.demoMode}</Text>
      <Text style={styles.demoText}>{t.common.demoModeHint}</Text>
    </View>
  );
}

export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12} style={styles.back}>
      <Text style={styles.backText}>‹ {label}</Text>
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={Brand.champagneDeep} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screenRoot: { flex: 1, backgroundColor: Brand.cream },
  scroll: { flexGrow: 1, alignItems: 'center' },
  screenContent: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 16,
  },
  title: {
    fontFamily: Fonts?.serif,
    fontSize: 32,
    lineHeight: 40,
    color: Brand.ink,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: Brand.inkSoft,
  },
  button: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  button_primary: { backgroundColor: Brand.ink },
  button_secondary: { backgroundColor: Brand.ivory, borderWidth: 1, borderColor: Brand.champagneDeep },
  button_ghost: { backgroundColor: 'transparent' },
  button_danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#C9A1A1' },
  buttonLabel: { fontSize: 16, fontWeight: '600', letterSpacing: 0.5 },
  label_primary: { color: Brand.ivory },
  label_secondary: { color: Brand.ink },
  label_ghost: { color: Brand.gold },
  label_danger: { color: '#9A4F4F' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  field: { gap: 6 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: Brand.inkSoft,
  },
  input: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.ivory,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: Brand.ink,
  },
  inputMultiline: { minHeight: 110, textAlignVertical: 'top' },
  inputFocused: { borderColor: Brand.champagneDeep },
  inputError: { borderColor: '#C98B8B' },
  errorText: { fontSize: 13, color: '#9A4F4F' },
  hintText: { fontSize: 13, color: Brand.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.ivory,
  },
  chipSelected: { backgroundColor: Brand.champagne, borderColor: Brand.champagne },
  chipLabel: { fontSize: 14, color: Brand.inkSoft },
  chipLabelSelected: { color: Brand.ink, fontWeight: '600' },
  formError: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#F6E7E2',
    borderWidth: 1,
    borderColor: '#E7C9C0',
  },
  formErrorText: { color: '#8A4A40', fontSize: 14, lineHeight: 20 },
  notice: {
    borderRadius: 12,
    padding: 14,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.champagne,
  },
  noticeText: { color: Brand.ink, fontSize: 14, lineHeight: 21 },
  demo: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: Brand.creamDeep,
    gap: 2,
  },
  demoTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: Brand.gold, textTransform: 'uppercase' },
  demoText: { fontSize: 13, lineHeight: 18, color: Brand.inkSoft },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12 },
  sectionTitle: { fontFamily: Fonts?.serif, fontSize: 22, color: Brand.ink },
  sectionAction: { fontSize: 14, fontWeight: '600', color: Brand.gold },
  card: {
    borderRadius: 18,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.line,
    padding: 16,
    gap: 12,
  },
  muted: { fontSize: 14, lineHeight: 20, color: Brand.inkSoft },
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  backText: { fontSize: 16, color: Brand.gold },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 48 },
});
