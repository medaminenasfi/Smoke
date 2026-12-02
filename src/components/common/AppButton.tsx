import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { AppText } from './AppText';

type AppButtonProps =
  | { label: string; href: Href; disabled?: boolean; onPress?: never }
  | { label: string; onPress: () => void; disabled?: boolean; href?: never };

export function AppButton(props: AppButtonProps) {
  const colors = useAppColors();
  const [isFocused, setIsFocused] = useState(false);
  const label = props.label;
  const href = 'href' in props ? props.href : undefined;
  const onPress = 'onPress' in props ? props.onPress : undefined;
  const disabled = props.disabled ?? false;

  const button = (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityState={{ disabled }}
      onBlur={() => setIsFocused(false)}
      onFocus={() => setIsFocused(true)}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.primary,
          borderColor: isFocused ? colors.focus : 'transparent',
          opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText style={[styles.label, { color: colors.background }]}>
        {label}
      </AppText>
    </Pressable>
  );

  return href ? (
    <Link href={href} asChild>
      {button}
    </Link>
  ) : (
    button
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  label: {
    fontWeight: '700',
  },
});
