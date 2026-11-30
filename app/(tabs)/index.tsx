import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText } from '@/components/common';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function HomeScreen() {
  const colors = useAppColors();
  const router = useRouter();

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
          PHASE 1 · APP FOUNDATION
        </AppText>
        <AppText variant="heading">Your app shell is ready</AppText>
        <AppText style={{ color: colors.muted }}>
          Account setup, cigarette logging, packs, wallet, and timer flows will
          be added in the next development phases.
        </AppText>
      </View>
      <AppButton
        label="View pack setup"
        onPress={() => router.push('/packs')}
      />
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
