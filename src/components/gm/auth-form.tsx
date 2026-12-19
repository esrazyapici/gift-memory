import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LanguageSwitch } from '@/components/welcome/language-switch';
import { Brand } from '@/constants/theme';
import { authService } from '@/data/auth-service';
import { AppError } from '@/data/types';
import { isStrongPassword, isValidEmail } from '@/data/validation';
import { useLanguage } from '@/i18n/language-context';

import { BackLink, Button, DemoBadge, FormError, Notice, Screen, Subtitle, TextField, Title } from './ui';

type Mode = 'sign-up' | 'sign-in';
type Errors = Partial<Record<'name' | 'email' | 'password', string>>;

export function AuthForm({ mode }: { mode: Mode }) {
  const { t, language } = useLanguage();
  const isSignUp = mode === 'sign-up';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): Errors => {
    const next: Errors = {};
    if (isSignUp && !name.trim()) next.name = t.auth.errors.nameRequired;
    if (!isValidEmail(email)) next.email = t.auth.errors.emailInvalid;
    if (isSignUp && !isStrongPassword(password)) next.password = t.auth.errors.passwordWeak;
    if (!isSignUp && !password) next.password = t.auth.errors.passwordRequired;
    return next;
  };

  const submit = async () => {
    setFormError(null);
    setNotice(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      if (isSignUp) {
        const result = await authService.signUp({
          email: email.trim(),
          password,
          displayName: name.trim(),
          language,
        });
        if (result.needsEmailConfirmation) {
          setNotice(t.auth.checkEmail);
          return;
        }
      } else {
        await authService.signIn({ email: email.trim(), password });
      }
      router.replace('/home');
    } catch (error) {
      const code = error instanceof AppError ? error.code : 'unknown';
      setFormError(t.auth.errors[code]);
    } finally {
      setSubmitting(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <View style={styles.topBar}>
        <BackLink label={t.common.back} onPress={goBack} />
        <LanguageSwitch />
      </View>

      <View style={styles.header}>
        <Title>{isSignUp ? t.auth.signUpTitle : t.auth.signInTitle}</Title>
        <Subtitle>{isSignUp ? t.auth.signUpSubtitle : t.auth.signInSubtitle}</Subtitle>
      </View>

      <DemoBadge />
      <FormError message={formError} />
      {notice ? <Notice message={notice} /> : null}

      <View style={styles.form}>
        {isSignUp && (
          <TextField
            label={t.auth.name}
            placeholder={t.auth.namePlaceholder}
            value={name}
            onChangeText={setName}
            error={errors.name}
            autoComplete="name"
            textContentType="name"
            maxLength={80}
          />
        )}
        <TextField
          label={t.auth.email}
          placeholder={t.auth.emailPlaceholder}
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType={isSignUp ? 'username' : 'emailAddress'}
          maxLength={254}
        />
        <TextField
          label={t.auth.password}
          placeholder={isSignUp ? t.auth.passwordPlaceholder : undefined}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          hint={isSignUp ? t.auth.passwordHint : undefined}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          textContentType={isSignUp ? 'newPassword' : 'password'}
          maxLength={128}
          onSubmitEditing={submit}
        />
      </View>

      <Button
        label={isSignUp ? t.auth.submitSignUp : t.auth.submitSignIn}
        onPress={submit}
        loading={submitting}
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchText}>{isSignUp ? t.auth.haveAccount : t.auth.noAccount}</Text>
        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => router.replace(isSignUp ? '/sign-in' : '/sign-up')}>
          <Text style={styles.switchLink}>{isSignUp ? t.auth.goSignIn : t.auth.goSignUp}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  header: { gap: 8, marginTop: 24, marginBottom: 8 },
  form: { gap: 16, marginVertical: 8 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 },
  switchText: { color: Brand.inkSoft, fontSize: 14 },
  switchLink: { color: Brand.gold, fontSize: 14, fontWeight: '600' },
});
