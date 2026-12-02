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
  validateNewPassword,
  validatePasswordConfirmation,
} from '@/features/auth/auth-validation';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function SignupScreen() {
  const colors = useAppColors();
  const { resendConfirmation, signUp } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = getSafeReturnDestination(params.returnTo);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validateNewPassword(password);
    const nextConfirmationError = validatePasswordConfirmation(
      password,
      confirmation,
    );
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setConfirmationError(nextConfirmationError);
    setFormError(null);
    if (nextEmailError || nextPasswordError || nextConfirmationError) {
      return;
    }

    setIsSubmitting(true);
    const result = await signUp(normalizeEmail(email), password);
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    if (result.value.needsEmailConfirmation) {
      setConfirmationEmail(normalizeEmail(email));
      return;
    }

    router.replace(returnTo ?? '/(tabs)');
  };

  const handleResend = async () => {
    if (!confirmationEmail) {
      return;
    }

    setIsSubmitting(true);
    setResendMessage(null);
    const result = await resendConfirmation(confirmationEmail);
    setIsSubmitting(false);
    setResendMessage(
      result.ok
        ? 'If this address can receive a confirmation, a new email will arrive shortly.'
        : result.message,
    );
  };

  if (confirmationEmail) {
    return (
      <AppScreen
        title="Check your email"
        description={`If this address can be registered, a confirmation link was sent to ${confirmationEmail}.`}
      >
        <View style={{ gap: spacing.md }}>
          {resendMessage ? (
            <AppText
              accessibilityRole={
                resendMessage.startsWith('If this address') ? 'status' : 'alert'
              }
              style={{
                color: resendMessage.startsWith('If this address')
                  ? colors.muted
                  : colors.danger,
              }}
            >
              {resendMessage}
            </AppText>
          ) : null}
          <AuthSubmitButton
            disabled={isSubmitting}
            label={isSubmitting ? 'Sending…' : 'Resend confirmation email'}
            onPress={() => void handleResend()}
          />
          <AuthLink
            href={{
              pathname: '/(auth)/login',
              params: returnTo ? { returnTo } : {},
            }}
            label="Return to log in"
          />
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen
      title="Create your account"
      description="Your tracking data is private to your account."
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
          autoComplete="new-password"
          error={passwordError}
          label="Password"
          onChangeText={(value) => {
            setPassword(value);
            setPasswordError(null);
          }}
          value={password}
        />
        <AuthPasswordField
          autoComplete="new-password"
          error={confirmationError}
          label="Confirm password"
          onChangeText={(value) => {
            setConfirmation(value);
            setConfirmationError(null);
          }}
          value={confirmation}
        />
        {formError ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {formError}
          </AppText>
        ) : null}
        <AuthSubmitButton
          disabled={isSubmitting}
          label={isSubmitting ? 'Creating account…' : 'Create account'}
          onPress={() => void handleSubmit()}
        />
        <AuthLink
          href={{
            pathname: '/(auth)/login',
            params: returnTo ? { returnTo } : {},
          }}
          label="Already have an account? Log in"
        />
      </View>
    </AppScreen>
  );
}
