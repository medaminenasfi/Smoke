import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { AppText } from './AppText';

type AppScreenProps = PropsWithChildren<{
  title: string;
  description?: string;
}>;

export function AppScreen({ children, description, title }: AppScreenProps) {
  const colors = useAppColors();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heading}>
          <AppText variant="title">{title}</AppText>
          {description ? (
            <AppText style={{ color: colors.muted }}>{description}</AppText>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: spacing.lg,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 760,
  },
  heading: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
});
