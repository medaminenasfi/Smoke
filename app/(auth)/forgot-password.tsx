import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppScreen, AppText } from '@/components/common';
import {
  AuthLink,
  AuthSubmitButton,
  AuthTextField,
} from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  getSafeReturnDestination,
  normalizeEmail,
  validateEmail,
} from '@/features/auth/auth-validation';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function ForgotPasswordScreen() {
  const colors = useAppColors();
  const { requestReset } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = getSafeReturnDestination(params.returnTo);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasRequested, setHasRequested] = useState(false);

  const handleSubmit = async () => {
    const nextEmailError = validateEmail(email);
    setEmailError(nextEmailError);
    setFormError(null);
    if (nextEmailError) {
      return;
    }

    setIsSubmitting(true);
    const result = await requestReset(normalizeEmail(email));
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setHasRequested(true);
  };

  return (
    <AppScreen
      title="Reset your password"
      description={
        hasRequested
          ? 'If an account exists for this address, a reset link will arrive shortly.'
          : 'Enter the email address linked to your account.'
      }
    >
      <View style={{ gap: spacing.md }}>
        {!hasRequested ? (
          <>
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
            {formError ? (
              <AppText
                accessibilityRole="alert"
                style={{ color: colors.danger }}
              >
                {formError}
              </AppText>
            ) : null}
            <AuthSubmitButton
              disabled={isSubmitting}
              label={isSubmitting ? 'Sending…' : 'Send reset link'}
              onPress={() => void handleSubmit()}
            />
          </>
        ) : (
          <AppText accessibilityRole="status" style={{ color: colors.muted }}>
            Check your inbox and spam folder. For security, this message is the
            same whether or not an account exists.
          </AppText>
        )}
        <AuthLink
          href={{
            pathname: '/(auth)/login',
            params: returnTo ? { returnTo } : {},
          }}
          label="Back to log in"
        />
      </View>
    </AppScreen>
  );
}
