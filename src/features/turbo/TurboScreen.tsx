import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  AppButton,
  AppScreen,
  AppText,
  ErrorState,
  LoadingState,
} from '@/components/common';
import { formatTurboTimeRemaining } from '@/features/turbo/turbo-service';
import { useDashboardSummary } from '@/features/smoke/use-smoke-queries';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { useTurboSettings } from './use-turbo-settings';
import {
  validateTurboSettings,
  type TurboSettingsDraft,
  type TurboSettingsErrors,
} from './turbo-validation';

const DEFAULT_DRAFT: TurboSettingsDraft = {
  limit: '3',
  windowMinutes: '60',
  cooldownMinutes: '45',
};

export function TurboScreen() {
  const colors = useAppColors();
  const { query, save, isSaving } = useTurboSettings();
  const summary = useDashboardSummary();
  const [draft, setDraft] = useState<TurboSettingsDraft | null>(null);
  const [errors, setErrors] = useState<TurboSettingsErrors>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const currentDraft =
    draft ??
    (query.data
      ? {
          limit: String(query.data.limit),
          windowMinutes: String(query.data.windowMinutes),
          cooldownMinutes: String(query.data.cooldownMinutes),
        }
      : DEFAULT_DRAFT);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const updateField = (field: keyof TurboSettingsDraft, value: string) => {
    setDraft((current) => ({ ...currentDraft, ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFeedback(null);
    setSaveError(null);
  };

  const saveSettings = async () => {
    const result = validateTurboSettings(currentDraft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setFeedback(null);
    setSaveError(null);
    try {
      await save(result.value);
      setFeedback('Turbo settings saved. New logs use these rules.');
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Could not save Turbo settings. Please retry.',
      );
    }
  };

  const activeTurbo = summary.data?.activeTurbo;
  const remainingSeconds = activeTurbo
    ? (Date.parse(activeTurbo.cooldownEndsAt) - now) / 1000
    : 0;

  return (
    <AppScreen
      title="Turbo Mode"
      description="Choose when the app marks a fast-smoking window. Turbo is a private tracking signal, not a limit: you can always log a cigarette."
    >
      {query.isPending ? <LoadingState label="Loading Turbo settings" /> : null}
      {query.isError ? (
        <View style={styles.group}>
          <ErrorState
            title="Could not load Turbo settings"
            message={query.error.message}
          />
          <AppButton label="Retry" onPress={() => void query.refetch()} />
        </View>
      ) : null}

      {summary.data ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <AppText variant="heading">
            {activeTurbo && remainingSeconds > 0
              ? 'Turbo is active'
              : 'Current pace'}
          </AppText>
          <AppText style={{ color: colors.muted }}>
            {activeTurbo && remainingSeconds > 0
              ? `${formatTurboTimeRemaining(remainingSeconds)} remaining in cooldown.`
              : 'No active cooldown.'}
          </AppText>
          <AppText style={{ color: colors.muted }}>
            {summary.data.turboWindowCount} of{' '}
            {summary.data.turboSettings.limit} cigarettes in the last{' '}
            {summary.data.turboSettings.windowMinutes} minutes.
          </AppText>
        </View>
      ) : null}

      {query.data ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <AppText variant="heading">Your Turbo rules</AppText>
          <AppText style={{ color: colors.muted }}>
            The threshold is inclusive. For example, 3 cigarettes in 60 minutes
            starts Turbo on the third log. The window moves continuously; the
            cooldown starts when the threshold is reached.
          </AppText>

          <SettingField
            accessibilityLabel="Cigarettes before Turbo starts"
            error={errors.limit}
            label="Cigarettes in the window"
            onChangeText={(value) => updateField('limit', value)}
            value={currentDraft.limit}
          />
          <SettingField
            accessibilityLabel="Turbo rolling window in minutes"
            error={errors.windowMinutes}
            label="Rolling window (minutes)"
            onChangeText={(value) => updateField('windowMinutes', value)}
            value={currentDraft.windowMinutes}
          />
          <SettingField
            accessibilityLabel="Turbo cooldown in minutes"
            error={errors.cooldownMinutes}
            label="Cooldown (minutes)"
            onChangeText={(value) => updateField('cooldownMinutes', value)}
            value={currentDraft.cooldownMinutes}
          />

          {saveError ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {saveError}
            </AppText>
          ) : null}
          {feedback ? (
            <AppText
              accessibilityRole="status"
              style={{ color: colors.primary }}
            >
              {feedback}
            </AppText>
          ) : null}
          <AppButton
            disabled={isSaving || query.isPending}
            icon="save-outline"
            label={isSaving ? 'Saving…' : 'Save Turbo settings'}
            onPress={() => void saveSettings()}
          />
        </View>
      ) : null}
    </AppScreen>
  );
}

function SettingField({
  accessibilityLabel,
  error,
  label,
  onChangeText,
  value,
}: {
  accessibilityLabel: string;
  error?: string;
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        keyboardType="number-pad"
        maxLength={6}
        onChangeText={onChangeText}
        style={[
          styles.input,
          {
            backgroundColor: colors.background,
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

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
});
