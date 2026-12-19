import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GiftMemoryLogo } from '@/components/welcome/gift-memory-logo';
import { LanguageSwitch } from '@/components/welcome/language-switch';
import { Brand, Fonts } from '@/constants/theme';
import { useLanguage } from '@/i18n/language-context';

export default function WelcomeScreen() {
  const { t } = useLanguage();

  const handleCreateAccount = () => router.push('/sign-up');
  const handleSignIn = () => router.push('/sign-in');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {/* Yumuşak, katmanlı arka plan ışıltıları */}
      <View pointerEvents="none" style={[styles.glow, styles.glowTop]} />
      <View pointerEvents="none" style={[styles.glow, styles.glowBottom]} />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
          <View style={styles.content}>
            <Animated.View entering={FadeInDown.duration(500)} style={styles.topBar}>
              <LanguageSwitch />
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(120).duration(700)} style={styles.hero}>
              <GiftMemoryLogo />
              <Text style={styles.tagline}>{t.welcome.tagline}</Text>
              <Text style={styles.description}>{t.welcome.description}</Text>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(300).duration(700)} style={styles.actions}>
              <Pressable
                onPress={handleCreateAccount}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
                <Text style={styles.primaryLabel}>{t.welcome.createAccount}</Text>
              </Pressable>

              <Pressable
                onPress={handleSignIn}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                <Text style={styles.secondaryLabel}>{t.welcome.signIn}</Text>
              </Pressable>

              <Text style={styles.footer}>{t.welcome.footer}</Text>
            </Animated.View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.cream,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    borderRadius: 9999,
  },
  glowTop: {
    width: 520,
    height: 520,
    top: -260,
    alignSelf: 'center',
    backgroundColor: Brand.ivory,
    opacity: 0.9,
  },
  glowBottom: {
    width: 460,
    height: 460,
    bottom: -300,
    right: -160,
    backgroundColor: Brand.creamDeep,
    opacity: 0.7,
  },
  safeArea: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    paddingHorizontal: 28,
    paddingTop: 12,
    paddingBottom: 28,
  },
  topBar: {
    alignItems: 'flex-end',
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 18,
  },
  tagline: {
    marginTop: 14,
    fontFamily: Fonts?.serif,
    fontStyle: 'italic',
    fontSize: 20,
    color: Brand.gold,
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    color: Brand.inkSoft,
    textAlign: 'center',
    maxWidth: 320,
  },
  actions: {
    gap: 14,
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.ink,
    shadowColor: Brand.ink,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  primaryLabel: {
    color: Brand.ivory,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  secondaryButton: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Brand.champagneDeep,
    backgroundColor: Brand.ivory,
  },
  secondaryLabel: {
    color: Brand.ink,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  footer: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12,
    letterSpacing: 1.2,
    color: Brand.inkSoft,
    opacity: 0.8,
  },
});
