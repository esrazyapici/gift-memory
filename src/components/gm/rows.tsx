import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import { useLanguage } from '@/i18n/language-context';

import { Button } from './ui';

/** Dokunulabilir kart satırı (özel gün, anı, hediye, liste listelerinde ortak). */
export function RowCard({
  title,
  subtitle,
  meta,
  right,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  right?: string | null;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={3}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.meta} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
        {meta ? (
          <Text style={styles.meta} numberOfLines={2}>
            {meta}
          </Text>
        ) : null}
      </View>
      {right ? <Text style={styles.right}>{right}</Text> : null}
    </Pressable>
  );
}

export function RowList({ children }: { children: ReactNode }) {
  return <View style={styles.list}>{children}</View>;
}

/** "Sil" → onay kutusu → "Sil / Vazgeç" akışı. */
export function DeleteSection({
  confirmText,
  open,
  onOpen,
  onCancel,
  onConfirm,
  loading,
}: {
  confirmText: string;
  open: boolean;
  onOpen: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  loading?: boolean;
}) {
  const { t } = useLanguage();
  if (!open) return <Button label={t.common.delete} variant="ghost" onPress={onOpen} />;
  return (
    <View style={styles.confirm}>
      <Text style={styles.confirmText}>{confirmText}</Text>
      <Button label={t.common.delete} variant="danger" onPress={onConfirm} loading={loading} />
      <Button label={t.common.cancel} variant="ghost" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  pressed: { opacity: 0.85 },
  title: { fontSize: 16, fontWeight: '600', color: Brand.ink, lineHeight: 22 },
  meta: { fontSize: 13, color: Brand.inkSoft, marginTop: 2 },
  right: { fontSize: 13, fontWeight: '600', color: Brand.gold },
  confirm: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: '#F6E7E2' },
  confirmText: { fontSize: 14, lineHeight: 20, color: '#8A4A40', textAlign: 'center' },
});
