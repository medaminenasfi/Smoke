import { StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText } from '@/components/common';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function HomeScreen() {
  const colors = useAppColors();

  return (
    <AppScreen
      title="Smoke Tracker"
      description="A calm, private place to record smoking and spot patterns."
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <AppText variant="eyebrow" style={{ color: colors.primary }}>
          PHASE 5 · PACKS AND WALLET
        </AppText>
        <AppText variant="heading">Your packs are ready to manage</AppText>
        <AppText style={{ color: colors.muted }}>
          Buy packs from shared brands, choose your active pack, and keep a
          self-recorded wallet balance. Cigarette logging and timers are still
          in development.
        </AppText>
      </View>
      <AppButton label="Manage packs and wallet" href="/packs" />
      <AppButton label="Browse shared brands" href="/brands" />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
});
