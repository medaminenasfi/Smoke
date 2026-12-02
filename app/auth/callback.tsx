import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppScreen, AppText } from '@/components/common';
import { AuthLink, AuthSubmitButton } from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export default function AuthCallbackScreen() {
  const colors = useAppColors();
  const { exchangeCode } = useAuth();
  const params = useLocalSearchParams<{
    code?: string | string[];
    error?: string | string[];
    error_description?: string | string[];
  }>();
  const code = firstParam(params.code);
  const callbackError = firstParam(params.error);
  const processedCode = useRef<string | null>(null);
  const [outcome, setOutcome] = useState<{
    code: string;
    message: string;
    error: boolean;
  } | null>(null);
  const invalidLink =
    Boolean(callbackError) || !code
      ? 'This verification link is invalid or has expired. Request a new email and try again.'
      : null;
  const currentOutcome = code && outcome?.code === code ? outcome : null;
  const isLoading = !invalidLink && !currentOutcome;
  const error =
    invalidLink ?? (currentOutcome?.error ? currentOutcome.message : null);
  const message =
    currentOutcome && !currentOutcome.error
      ? currentOutcome.message
      : 'Verifying your email link…';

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
        setOutcome({
          code,
          error: false,
          message: 'Your email is confirmed. You can continue to your account.',
        });
      } else {
        setOutcome({ code, error: true, message: result.message });
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [callbackError, code, exchangeCode]);

  return (
    <AppScreen
      title={
        isLoading ? 'Verifying email' : error ? 'Link issue' : 'Email confirmed'
      }
    >
      <View style={{ gap: spacing.md }}>
        <AppText
          accessibilityRole={error ? 'alert' : 'status'}
          style={{ color: error ? colors.danger : colors.muted }}
        >
          {error ?? message}
        </AppText>
        {error ? (
          <AuthLink href="/(auth)/login" label="Return to log in" />
        ) : !isLoading ? (
          <AuthSubmitButton
            disabled={false}
            label="Continue"
            onPress={() => router.replace('/(tabs)')}
          />
        ) : null}
      </View>
    </AppScreen>
  );
}
