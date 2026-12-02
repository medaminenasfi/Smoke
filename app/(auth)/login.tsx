import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppScreen, AppText } from '@/components/common';
import {
  AuthLink,
  AuthPasswordField,
  AuthSubmitButton,
  AuthTextField,
} from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  getSafeReturnDestination,
  normalizeEmail,
  validateEmail,
  validateLoginPassword,
} from '@/features/auth/auth-validation';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function LoginScreen() {
  const colors = useAppColors();
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = getSafeReturnDestination(params.returnTo);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validateLoginPassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    const result = await signIn(normalizeEmail(email), password);
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    router.replace(returnTo ?? '/(tabs)');
  };

  return (
    <AppScreen
      title="Welcome back"
      description="Sign in to continue to your private Smoke Tracker account."
    >
      <View style={{ gap: spacing.md }}>
        <AuthTextField
          autoComplete="email"
          error={emailError}
          keyboardType="email-address"
          label="Email"
          onChangeText={(value) => {
            setEmail(value);
            setEmailError(null);
          }}
          value={email}
        />
        <AuthPasswordField
          autoComplete="current-password"
          error={passwordError}
          label="Password"
          onChangeText={(value) => {
            setPassword(value);
            setPasswordError(null);
          }}
          value={password}
        />
        {formError ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {formError}
          </AppText>
        ) : null}
        <AuthSubmitButton
          disabled={isSubmitting}
          label={isSubmitting ? 'Signing in…' : 'Log in'}
          onPress={() => void handleSubmit()}
        />
        <AuthLink
          href={{
            pathname: '/(auth)/forgot-password',
            params: returnTo ? { returnTo } : {},
          }}
          label="Forgot password?"
        />
        <AuthLink
          href={{
            pathname: '/(auth)/signup',
            params: returnTo ? { returnTo } : {},
          }}
          label="Create an account"
        />
      </View>
    </AppScreen>
  );
}
