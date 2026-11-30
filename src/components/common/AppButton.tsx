import { Pressable, StyleSheet } from 'react-native';

import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { AppText } from './AppText';

type AppButtonProps = {
  label: string;
  onPress: () => void;
};

export function AppButton({ label, onPress }: AppButtonProps) {
  const colors = useAppColors();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <AppText style={[styles.label, { color: colors.background }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  label: {
    fontWeight: '700',
  },
});
