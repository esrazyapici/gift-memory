import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import type { GiftIdea, OccasionKind } from '@/data/types';
import { suggestGifts } from '@/domain/suggestions';
import { useLanguage } from '@/i18n/language-context';
import { format } from '@/i18n/translations';

import { interestLabel } from './labels';
import { MutedText } from './ui';

type Props = {
  interests: string[];
  ideas: GiftIdea[];
  occasionKind?: OccasionKind;
  limit?: number;
  /** Verilirse katalog önerileri tek dokunuşla kişinin hediye fikirlerine eklenebilir. */
  onSave?: (title: string) => Promise<void>;
  showNote?: boolean;
  /** Daha önce verilen hediyeler önerilmez */
  givenTitles?: string[];
};

export function GiftSuggestions({ interests, ideas, occasionKind, limit = 6, onSave, showNote, givenTitles }: Props) {
  const { t, language } = useLanguage();
  const [savedNow, setSavedNow] = useState<string[]>([]);
  const suggestions = suggestGifts({ interests, savedIdeas: ideas, occasionKind, language, limit, givenTitles });

  return (
    <View style={styles.list}>
      {suggestions.map((s) => {
        const reason =
          s.source === 'saved'
            ? t.suggestions.saved
            : s.source === 'interest'
              ? format(t.suggestions.interest, { interest: interestLabel(t, s.interest!) })
              : t.suggestions.occasion;
        const isSaved = s.source === 'saved' || savedNow.includes(s.title);
        return (
          <View key={s.title} style={styles.item}>
            <Text style={styles.dot}>✦</Text>
            <View style={styles.body}>
              <Text style={styles.title}>{s.title}</Text>
              <Text style={styles.reason}>{reason}</Text>
            </View>
            {onSave && s.source !== 'saved' ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                disabled={isSaved}
                onPress={async () => {
                  await onSave(s.title);
                  setSavedNow((v) => [...v, s.title]);
                }}>
                <Text style={[styles.save, isSaved && styles.saved]}>
                  {isSaved ? t.suggestions.savedIdea : t.suggestions.saveIdea}
                </Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {showNote ? <MutedText>{t.suggestions.note}</MutedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { color: Brand.champagneDeep, fontSize: 12 },
  body: { flex: 1, gap: 1 },
  title: { fontSize: 15, color: Brand.ink, fontWeight: '500' },
  reason: { fontSize: 12, color: Brand.inkSoft },
  save: { fontSize: 13, color: Brand.gold, fontWeight: '600' },
  saved: { color: Brand.inkSoft },
});
