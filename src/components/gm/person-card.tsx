import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Fonts } from '@/constants/theme';
import type { Person } from '@/data/types';
import type { UpcomingOccasion } from '@/domain/occasions';
import { useLanguage } from '@/i18n/language-context';

import { countdownLabel, occasionName } from './labels';

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase())
    .join('');
}

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  );
}

export function PersonCard({
  person,
  next,
  onPress,
}: {
  person: Person;
  next?: UpcomingOccasion;
  onPress: () => void;
}) {
  const { t } = useLanguage();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={person.name}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Avatar name={person.name} />
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {person.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {t.people.relationships[person.relationship]}
          {next ? `  ·  ${occasionName(t, next.occasion)} — ${countdownLabel(t, next.daysLeft)}` : ''}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Brand.ivory,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  pressed: { opacity: 0.85 },
  avatar: {
    backgroundColor: Brand.cream,
    borderWidth: 1,
    borderColor: Brand.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts?.serif, color: Brand.gold },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600', color: Brand.ink },
  meta: { fontSize: 13, color: Brand.inkSoft },
  chevron: { fontSize: 24, color: Brand.champagneDeep },
});
