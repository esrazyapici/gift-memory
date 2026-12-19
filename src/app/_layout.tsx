import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { Brand } from '@/constants/theme';
import { LanguageProvider } from '@/i18n/language-context';
import { configureNotifications } from '@/notifications/device';
import { SessionProvider, useSession } from '@/providers/session-provider';

SplashScreen.preventAutoHideAsync();
configureNotifications();

// Gift Memory her zaman krem/ivory paletiyle açılır.
const GiftMemoryTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Brand.cream,
    card: Brand.ivory,
    text: Brand.ink,
    border: Brand.line,
    primary: Brand.champagneDeep,
  },
};

export default function RootLayout() {
  return (
    <LanguageProvider>
      <SessionProvider>
        <ThemeProvider value={GiftMemoryTheme}>
          <RootNavigator />
        </ThemeProvider>
      </SessionProvider>
    </LanguageProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();

  // Oturum geri yüklenene kadar açılış ekranı görünür kalır.
  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Brand.cream } }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}
