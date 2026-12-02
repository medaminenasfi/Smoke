import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { AppText } from '@/components/common';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

type AuthFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  autoComplete?: 'email' | 'new-password' | 'current-password';
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
};

export function AuthTextField({
  autoCapitalize = 'none',
  autoComplete,
  error,
  keyboardType,
  label,
  onChangeText,
  value,
}: AuthFieldProps) {
  const colors = useAppColors();

  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={false}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            color: colors.text,
          },
        ]}
        value={value}
      />
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function AuthPasswordField({
  autoComplete = 'new-password',
  error,
  label,
  onChangeText,
  value,
}: Omit<AuthFieldProps, 'autoCapitalize' | 'keyboardType'>) {
  const colors = useAppColors();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <View style={styles.passwordRow}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="none"
          autoComplete={autoComplete}
          autoCorrect={false}
          onChangeText={onChangeText}
          secureTextEntry={!isVisible}
          style={[
            styles.input,
            styles.passwordInput,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : colors.border,
              color: colors.text,
            },
          ]}
          value={value}
        />
        <Pressable
          accessibilityLabel={isVisible ? 'Hide password' : 'Show password'}
          accessibilityRole="button"
          onPress={() => setIsVisible((visible) => !visible)}
          style={({ pressed }) => [
            styles.visibilityButton,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText style={{ color: colors.primary }}>
            {isVisible ? 'Hide' : 'Show'}
          </AppText>
        </Pressable>
      </View>
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function AuthSubmitButton({
  disabled,
  label,
  onPress,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  const colors = useAppColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.submitButton,
        {
          backgroundColor: colors.primary,
          opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText style={{ color: colors.background, fontWeight: '700' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function AuthLink({ href, label }: { href: Href; label: string }) {
  const colors = useAppColors();

  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
      >
        <AppText style={{ color: colors.primary }}>{label}</AppText>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  passwordInput: {
    flex: 1,
    paddingRight: 76,
  },
  passwordRow: {
    justifyContent: 'center',
  },
  visibilityButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    position: 'absolute',
    right: 0,
  },
  submitButton: {
    alignItems: 'center',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
});
