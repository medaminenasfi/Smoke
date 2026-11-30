import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { AppText } from './AppText';

type FeedbackStateProps = {
  title: string;
  message: string;
};

export function EmptyState({ message, title }: FeedbackStateProps) {
  return <MessageState message={message} title={title} />;
}

export function ErrorState({ message, title }: FeedbackStateProps) {
  return <MessageState message={message} title={title} isError />;
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const colors = useAppColors();

  return (
    <View
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      style={styles.container}
    >
      <ActivityIndicator color={colors.primary} />
      <AppText style={{ color: colors.muted }}>{label}</AppText>
    </View>
  );
}

function MessageState({
  isError = false,
  message,
  title,
}: FeedbackStateProps & { isError?: boolean }) {
  const colors = useAppColors();

  return (
    <View
      accessibilityRole={isError ? 'alert' : 'summary'}
      style={[
        styles.container,
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <AppText
        variant="heading"
        style={isError ? { color: colors.danger } : undefined}
      >
        {title}
      </AppText>
      <AppText style={{ color: colors.muted }}>{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: 1,
  },
});
