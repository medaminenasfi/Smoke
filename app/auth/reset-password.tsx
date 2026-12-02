import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppScreen, AppText } from '@/components/common';
import {
  AuthLink,
  AuthPasswordField,
  AuthSubmitButton,
} from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  validateNewPassword,
  validatePasswordConfirmation,
} from '@/features/auth/auth-validation';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export default function ResetPasswordScreen() {
  const colors = useAppColors();
  const { exchangeCode, updatePassword } = useAuth();
  const params = useLocalSearchParams<{
    code?: string | string[];
    error?: string | string[];
  }>();
  const code = firstParam(params.code);
  const callbackError = firstParam(params.error);
  const processedCode = useRef<string | null>(null);
  const [linkOutcome, setLinkOutcome] = useState<{
    code: string;
    error: string | null;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdated, setIsUpdated] = useState(false);
  const invalidLinkMessage =
    callbackError || !code
      ? 'This reset link is invalid or has expired. Request a new reset email.'
      : null;
  const currentLinkOutcome =
    code && linkOutcome?.code === code ? linkOutcome : null;
  const isLoading = !invalidLinkMessage && !currentLinkOutcome;
  const isReady = Boolean(currentLinkOutcome && !currentLinkOutcome.error);
  const linkError = invalidLinkMessage ?? currentLinkOutcome?.error ?? null;

  useEffect(() => {
    let isCurrent = true;

    if (callbackError || !code) {
      return;
    }

    if (processedCode.current === code) {
      return () => {
        isCurrent = false;
      };
    }
    processedCode.current = code;

    void exchangeCode(code).then((result) => {
      if (!isCurrent) {
        return;
      }

      if (result.ok) {
        setLinkOutcome({ code, error: null });
      } else {
        setLinkOutcome({ code, error: result.message });
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [callbackError, code, exchangeCode]);

  const handleSubmit = async () => {
    const nextPasswordError = validateNewPassword(password);
    const nextConfirmationError = validatePasswordConfirmation(
      password,
      confirmation,
    );
    setPasswordError(nextPasswordError);
    setConfirmationError(nextConfirmationError);
    setFormError(null);
    if (nextPasswordError || nextConfirmationError) {
      return;
    }

    setIsSubmitting(true);
    const result = await updatePassword(password);
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setIsUpdated(true);
  };

  return (
    <AppScreen
      title={isUpdated ? 'Password updated' : 'Choose a new password'}
      description={
        isUpdated
          ? 'Your password has been updated.'
          : 'Use at least 8 characters for your new password.'
      }
    >
      <View style={{ gap: spacing.md }}>
        {formError || linkError ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {formError ?? linkError}
          </AppText>
        ) : null}
        {isUpdated ? (
          <AuthSubmitButton
            disabled={false}
            label="Continue"
            onPress={() => router.replace('/(tabs)')}
          />
        ) : isLoading ? (
          <AppText accessibilityRole="status" style={{ color: colors.muted }}>
            Checking your reset link…
          </AppText>
        ) : isReady ? (
          <>
            <AuthPasswordField
              autoComplete="new-password"
              error={passwordError}
              label="New password"
              onChangeText={(value) => {
                setPassword(value);
                setPasswordError(null);
              }}
              value={password}
            />
            <AuthPasswordField
              autoComplete="new-password"
              error={confirmationError}
              label="Confirm new password"
              onChangeText={(value) => {
                setConfirmation(value);
                setConfirmationError(null);
              }}
              value={confirmation}
            />
            <AuthSubmitButton
              disabled={isSubmitting}
              label={isSubmitting ? 'Updating…' : 'Update password'}
              onPress={() => void handleSubmit()}
            />
          </>
        ) : (
          <AuthLink
            href="/(auth)/forgot-password"
            label="Request a new reset email"
          />
        )}
      </View>
    </AppScreen>
  );
}
