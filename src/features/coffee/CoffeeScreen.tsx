import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import {
  AppButton,
  AppScreen,
  AppText,
  ErrorState,
  LoadingState,
} from '@/components/common';
import { useAuth } from '@/features/auth/AuthProvider';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { requestDeviceNotificationPermission } from './coffee-notifications';
import {
  getTimeRemainingSeconds,
  type CoffeeTimer,
  type CoffeeTimerAction,
} from './coffee-service';
import {
  validateCoffeeTimerDraft,
  type CoffeeRuleType,
  type CoffeeTimerDraft,
  type CoffeeTimerDraftErrors,
} from './coffee-validation';
import { useDeviceNotificationPreference } from './use-device-notification-preference';
import { useCoffeeTimer, useCoffeeTimerAction } from './use-coffee-queries';

const INITIAL_DRAFT: CoffeeTimerDraft = {
  name: '',
  ruleType: 'time',
  ruleValue: '20',
};

const PRESETS: Record<CoffeeRuleType, { label: string; value: number }[]> = {
  time: [
    { label: '10 min', value: 10 },
    { label: '20 min', value: 20 },
    { label: '30 min', value: 30 },
  ],
  count: [
    { label: '1 cigarette', value: 1 },
    { label: '3 cigarettes', value: 3 },
    { label: '5 cigarettes', value: 5 },
  ],
};

export function CoffeeScreen() {
  const colors = useAppColors();
  const { session } = useAuth();
  const userId = session?.user.id;
  const timerQuery = useCoffeeTimer();
  const actionMutation = useCoffeeTimerAction();
  const notificationPreference = useDeviceNotificationPreference();
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<CoffeeTimerDraftErrors>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(
    null,
  );
  const [now, setNow] = useState(() => Date.now());
  const timer = timerQuery.data?.timer ?? null;
  const notificationsEnabled = notificationPreference.enabled;
  const isSavingPreference =
    notificationPreference.isLoading || notificationPreference.isSaving;

  useEffect(() => {
    if (timer?.status !== 'active' || timer.rule_type !== 'time') {
      return;
    }
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [timer?.id, timer?.rule_type, timer?.status]);

  const setRuleType = (ruleType: CoffeeRuleType) => {
    setDraft((current) => ({
      ...current,
      name: '',
      ruleType,
      ruleValue: String(PRESETS[ruleType][1].value),
    }));
    setFieldErrors({});
  };

  const startTimer = async () => {
    const result = validateCoffeeTimerDraft(draft);
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }

    setActionError(null);
    setFieldErrors({});
    await performAction({
      action: 'start',
      name: result.value.name,
      ruleType: result.value.ruleType,
      ruleValue: result.value.ruleValue,
    });
  };

  const performAction = async (action: CoffeeTimerAction) => {
    setActionError(null);
    try {
      await actionMutation.mutateAsync(action);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Could not update the Coffee timer. Please retry.',
      );
    }
  };

  const changeNotificationPreference = async (enabled: boolean) => {
    if (!userId || isSavingPreference) {
      return;
    }

    setNotificationError(null);
    try {
      await notificationPreference.update(enabled);

      if (!enabled) {
        setNotificationError('Timer notifications are turned off.');
        return;
      }

      const permission = await requestDeviceNotificationPermission();
      await notificationPreference.refreshPermission();
      await timerQuery.refetch();
      if (permission === 'unsupported') {
        setNotificationError(
          'Web cannot deliver background alerts. Keep the app open to see Coffee timer completion and Turbo warnings.',
        );
        return;
      }
      if (permission === 'denied') {
        setNotificationError(
          'Device notifications are not allowed. The timer still works while the app is open; enable notifications in device settings to receive alerts.',
        );
        return;
      }

      setNotificationError('Timer notifications are enabled on this device.');
    } catch {
      setNotificationError(
        'Could not update device notifications. Your timer is still saved; check device settings and retry.',
      );
    }
  };

  const activeTimeRemaining =
    timer?.status === 'active' && timer.rule_type === 'time' && timer.ends_at
      ? getTimeRemainingSeconds(timer.ends_at, now)
      : null;
  const timeTimerComplete =
    activeTimeRemaining !== null && activeTimeRemaining <= 0;
  const timerIsOpen = timer?.status === 'active' || timer?.status === 'paused';
  const timerIsComplete = timer?.status === 'completed' || timeTimerComplete;

  return (
    <AppScreen
      title="Coffee Mode"
      description="Set a time or cigarette-count goal. On supported devices, enabled alerts may notify you when a time goal ends; web shows completion in-app while open."
    >
      {timerQuery.isPending ? (
        <LoadingState label="Loading your Coffee timer" />
      ) : null}
      {timerQuery.isError ? (
        <View style={styles.group}>
          <ErrorState
            title="Could not load your Coffee timer"
            message={timerQuery.error.message}
          />
          <AppButton label="Retry" onPress={() => void timerQuery.refetch()} />
        </View>
      ) : null}

      {timerQuery.data ? (
        timerIsOpen && timer ? (
          <TimerPanel
            now={now}
            smokeCount={timerQuery.data.smokeCount}
            timer={timer}
            complete={timerIsComplete}
            remainingSeconds={activeTimeRemaining}
            notificationsEnabled={notificationsEnabled}
            notificationPermission={notificationPreference.permission}
            notificationPermissionError={notificationPreference.permissionError}
            isSavingPreference={isSavingPreference}
            onChangeNotifications={(enabled) =>
              void changeNotificationPreference(enabled)
            }
            onAction={(action) => void performAction(action)}
            isActionPending={actionMutation.isPending}
          />
        ) : timer ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AppText variant="heading">
              {timerIsComplete ? 'Goal reached' : 'Timer stopped'}
            </AppText>
            <AppText style={{ color: colors.muted }}>
              {formatRule(timer)}
            </AppText>
          </View>
        ) : null
      ) : null}

      {actionError ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {actionError}
        </AppText>
      ) : null}
      {notificationError ? (
        <AppText
          accessibilityRole="status"
          style={{
            color: notificationError.startsWith('Could not')
              ? colors.danger
              : colors.muted,
          }}
        >
          {notificationError}
        </AppText>
      ) : null}
      {notificationPreference.isError ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          Could not load your notification preference. Try changing it again.
        </AppText>
      ) : null}

      {(!timerIsOpen || (timerIsComplete && timer?.rule_type === 'time')) &&
      !timerQuery.isPending &&
      !timerQuery.isError ? (
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <AppText variant="heading">Set a goal</AppText>
          <AppText style={{ color: colors.muted }}>
            A count goal includes cigarettes logged from your pack or a shared
            brand. Logs made while paused do not count toward the goal.
          </AppText>

          <View style={styles.choices} accessibilityRole="radiogroup">
            <RuleChoice
              label="Time"
              selected={draft.ruleType === 'time'}
              onPress={() => setRuleType('time')}
            />
            <RuleChoice
              label="Cigarette count"
              selected={draft.ruleType === 'count'}
              onPress={() => setRuleType('count')}
            />
          </View>

          <AppText>
            {draft.ruleType === 'time' ? 'Minutes' : 'Cigarettes'}
          </AppText>
          <TextInput
            accessibilityLabel={
              draft.ruleType === 'time'
                ? 'Timer duration in minutes'
                : 'Cigarette count goal'
            }
            keyboardType="number-pad"
            maxLength={10}
            onChangeText={(ruleValue) =>
              setDraft((current) => ({ ...current, ruleValue }))
            }
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: fieldErrors.ruleValue
                  ? colors.danger
                  : colors.border,
                color: colors.text,
              },
            ]}
            value={draft.ruleValue}
          />
          {fieldErrors.ruleValue ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {fieldErrors.ruleValue}
            </AppText>
          ) : null}
          <View style={styles.choices}>
            {PRESETS[draft.ruleType].map((preset) => (
              <PresetChoice
                key={`${draft.ruleType}-${preset.value}`}
                label={preset.label}
                onPress={() => {
                  setDraft((current) => ({
                    ...current,
                    name: preset.label,
                    ruleValue: String(preset.value),
                  }));
                  setFieldErrors({});
                }}
              />
            ))}
          </View>

          <AppText>Optional name</AppText>
          <TextInput
            accessibilityLabel="Optional timer name"
            maxLength={160}
            onChangeText={(name) =>
              setDraft((current) => ({ ...current, name }))
            }
            placeholder="For example, morning break"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: fieldErrors.name ? colors.danger : colors.border,
                color: colors.text,
              },
            ]}
            value={draft.name}
          />
          {fieldErrors.name ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {fieldErrors.name}
            </AppText>
          ) : null}

          <NotificationPreference
            enabled={notificationsEnabled}
            disabled={isSavingPreference}
            onChange={changeNotificationPreference}
            permission={notificationPreference.permission}
            permissionError={notificationPreference.permissionError}
          />
          <AppButton
            disabled={actionMutation.isPending}
            label={actionMutation.isPending ? 'Starting…' : 'Start timer'}
            onPress={() => void startTimer()}
          />
        </View>
      ) : null}
    </AppScreen>
  );
}

function TimerPanel({
  complete,
  isActionPending,
  isSavingPreference,
  notificationsEnabled,
  notificationPermission,
  notificationPermissionError,
  now,
  onAction,
  onChangeNotifications,
  remainingSeconds,
  smokeCount,
  timer,
}: {
  complete: boolean;
  isActionPending: boolean;
  isSavingPreference: boolean;
  notificationsEnabled: boolean;
  notificationPermission?: 'granted' | 'denied' | 'unsupported';
  notificationPermissionError: boolean;
  now: number;
  onAction: (action: CoffeeTimerAction) => void;
  onChangeNotifications: (enabled: boolean) => void;
  remainingSeconds: number | null;
  smokeCount: number;
  timer: CoffeeTimer;
}) {
  const colors = useAppColors();
  const isTime = timer.rule_type === 'time';
  const isPaused = timer.status === 'paused';
  const progress = isTime
    ? null
    : isPaused
      ? timer.counted_before_pause
      : Math.max(0, smokeCount - timer.baseline_smoke_count);
  const displayedProgress =
    progress === null ? null : Math.min(progress, timer.rule_value);
  const progressLabel =
    displayedProgress === null
      ? null
      : `${displayedProgress} of ${timer.rule_value} cigarettes`;

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <AppText variant="heading">
        {timer.name ?? (isTime ? 'Time goal' : 'Cigarette-count goal')}
      </AppText>
      <AppText
        accessibilityRole={complete ? 'alert' : 'status'}
        style={{ color: complete ? colors.primary : colors.muted }}
      >
        {complete ? 'Goal reached' : isPaused ? 'Paused' : 'Timer active'}
      </AppText>
      <AppText style={styles.timerValue}>
        {isTime
          ? complete
            ? '00:00'
            : formatRemainingSeconds(remainingSeconds ?? 0)
          : progressLabel}
      </AppText>
      {isTime ? (
        <AppText style={{ color: colors.muted }}>
          {complete
            ? 'Your time goal has ended.'
            : isPaused
              ? `${formatRemainingSeconds(timer.remaining_seconds ?? 0)} remaining when resumed`
              : `Goal: ${timer.rule_value} minutes`}
        </AppText>
      ) : (
        <View
          accessibilityLabel={`Cigarette progress: ${progressLabel}`}
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: timer.rule_value,
            now: displayedProgress ?? 0,
            text: progressLabel ?? '',
          }}
          style={[styles.progressTrack, { backgroundColor: colors.border }]}
        >
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.primary,
                width: `${((displayedProgress ?? 0) / timer.rule_value) * 100}%`,
              },
            ]}
          />
        </View>
      )}

      <NotificationPreference
        enabled={notificationsEnabled}
        disabled={isSavingPreference}
        onChange={onChangeNotifications}
        permission={notificationPermission}
        permissionError={notificationPermissionError}
      />

      {!complete ? (
        <View style={styles.group}>
          <AppButton
            disabled={isActionPending}
            label={isActionPending ? 'Saving…' : isPaused ? 'Resume' : 'Pause'}
            onPress={() =>
              onAction({
                action: isPaused ? 'resume' : 'pause',
                timerId: timer.id,
              })
            }
          />
          <AppButton
            disabled={isActionPending}
            label="Reset timer"
            onPress={() => onAction({ action: 'reset', timerId: timer.id })}
          />
          <AppButton
            disabled={isActionPending}
            label="Stop timer"
            onPress={() => onAction({ action: 'stop', timerId: timer.id })}
          />
        </View>
      ) : null}

      <AppText style={{ color: colors.muted }}>
        Updated {new Date(now).toLocaleTimeString()}
      </AppText>
    </View>
  );
}

function RuleChoice({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.choice,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: colors.background,
        },
      ]}
    >
      <AppText style={{ fontWeight: selected ? '700' : '400' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

function PresetChoice({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.choice,
        { borderColor: colors.border, backgroundColor: colors.background },
      ]}
    >
      <AppText>{label}</AppText>
    </Pressable>
  );
}

function NotificationPreference({
  disabled,
  enabled,
  onChange,
  permission,
  permissionError,
}: {
  disabled: boolean;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  permission?: 'granted' | 'denied' | 'unsupported';
  permissionError: boolean;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.notificationPreference}>
      <View style={styles.notificationText}>
        <AppText style={{ fontWeight: '700' }}>Enable device alerts</AppText>
        <AppText style={{ color: colors.muted }}>
          On supported devices, alerts cover Coffee timer goals and newly
          triggered Turbo Mode. In-app status remains available if permission is
          off.
        </AppText>
        {enabled && permissionError ? (
          <AppText accessibilityRole="status" style={{ color: colors.danger }}>
            Could not check device notification permission. Timer and Turbo
            status remain available in the app.
          </AppText>
        ) : null}
        {enabled && permission === 'denied' ? (
          <AppText accessibilityRole="status" style={{ color: colors.danger }}>
            Device permission is off. Enable notifications for Smoke Tracker in
            your device settings; in-app alerts still work.
          </AppText>
        ) : null}
        {enabled && permission === 'unsupported' ? (
          <AppText accessibilityRole="status" style={{ color: colors.muted }}>
            Background notifications are unsupported here. Keep the app open to
            see timer completion and Turbo warnings.
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel="Enable Coffee Mode notifications"
        disabled={disabled}
        onValueChange={onChange}
        value={enabled}
      />
    </View>
  );
}

function formatRule(timer: CoffeeTimer): string {
  return timer.rule_type === 'time'
    ? `${timer.rule_value} minute goal`
    : `${timer.rule_value} cigarette goal`;
}

export function formatRemainingSeconds(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remaining = safeSeconds % 60;
  return [hours, minutes, remaining]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  choice: {
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  notificationPreference: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  notificationText: {
    flex: 1,
    gap: spacing.xs,
  },
  timerValue: {
    fontSize: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    borderRadius: 8,
    height: 14,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: 8,
    height: '100%',
  },
});
