import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { kv } from '@/lib/kv';

import { LANGUAGES, translations, type Language, type Translation } from './translations';

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translation;
};

const STORAGE_KEY = 'gm.language';
const LanguageContext = createContext<LanguageContextValue | null>(null);

function initialLanguage(): Language {
  const saved = kv.get(STORAGE_KEY);
  if (saved && (LANGUAGES as string[]).includes(saved)) return saved as Language;
  const deviceLocale = Intl.DateTimeFormat().resolvedOptions().locale?.toLowerCase() ?? '';
  return deviceLocale.startsWith('tr') ? 'tr' : deviceLocale ? 'en' : 'tr';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  // Web: <html lang> doğru olmalı; aksi halde büyük harf dönüşümü Türkçe İ/I kuralını bozar
  // ve ekran okuyucular yanlış dili kullanır.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage: (next: Language) => {
        kv.set(STORAGE_KEY, next);
        setLanguageState(next);
      },
      t: translations[language],
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return context;
}
