import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppButton, AppText } from '@/components/common';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';
import { synchronizePaceSpacingNotification } from '@/features/coffee/coffee-notifications';
import { useDeviceNotificationPreference } from '@/features/coffee/use-device-notification-preference';
import {
  DEFAULT_PACE_PREFERENCE,
  getPaceTimerProgress,
  parsePacePreference,
  type PacePreference,
} from './pace-timer';

const PREFERENCE_KEY_PREFIX = 'cigarette-spacing:';

export function PaceTimerCard({
  lastSmokedAt,
  userId,
}: {
  lastSmokedAt: string | null;
  userId: string;
}) {
  const colors = useAppColors();
  const deviceAlerts = useDeviceNotificationPreference();
  const [preference, setPreference] = useState<PacePreference | null>(null);
  const [now, setNow] = useState(() => new Date().getTime());
  const [error, setError] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let isCurrent = true;
    void AsyncStorage.getItem(`${PREFERENCE_KEY_PREFIX}${userId}`)
      .then((saved) => {
        if (!isCurrent) return;
        if (!saved) {
          setPreference(DEFAULT_PACE_PREFERENCE);
          return;
        }
        const parsed: unknown = JSON.parse(saved);
        setPreference(parsePacePreference(parsed));
      })
      .catch(() => {
        if (isCurrent) {
          setPreference(DEFAULT_PACE_PREFERENCE);
          setError('Could not load the saved spacing timer setting.');
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!preference?.active) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [preference?.active]);

  const timerProgress = getPaceTimerProgress(
    preference ?? DEFAULT_PACE_PREFERENCE,
    lastSmokedAt,
    now,
  );
  const notificationDeadline = timerProgress.deadlineMs;

  useEffect(() => {
    if (!preference || deviceAlerts.isLoading || deviceAlerts.isError) {
      return;
    }

    let isCurrent = true;
    void synchronizePaceSpacingNotification(
      userId,
      notificationDeadline === null ? null : new Date(notificationDeadline),
      preference.intervalMinutes,
      deviceAlerts.enabled,
    ).catch(() => {
      if (isCurrent) {
        setNotificationError(
          'The timer is running, but its device reminder could not be scheduled.',
        );
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [
    deviceAlerts.enabled,
    deviceAlerts.isError,
    deviceAlerts.isLoading,
    notificationDeadline,
    preference,
    userId,
  ]);

  const save = async (next: PacePreference) => {
    setError(null);
    setNotificationError(null);
    try {
      await AsyncStorage.setItem(
        `${PREFERENCE_KEY_PREFIX}${userId}`,
        JSON.stringify(next),
      );
      setPreference(next);
    } catch {
      setError('Could not save the spacing timer. Please try again.');
    }
  };

  if (!preference) return null;

  const { elapsedRatio, remainingMs } = timerProgress;
  const remainingMinutes = Math.floor(remainingMs / 60_000);
  const remainingSeconds = Math.floor((remainingMs % 60_000) / 1000);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.heading}>
        <View style={[styles.icon, { backgroundColor: colors.background }]}>
          <Ionicons name="timer-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.headingText}>
          <AppText variant="heading">Cigarette spacing</AppText>
          <AppText style={{ color: colors.muted }}>
            Optional reminder to leave a gap. It never blocks logging.
          </AppText>
        </View>
      </View>

      <View accessibilityRole="radiogroup" style={styles.choices}>
        {([15, 20] as const).map((minutes) => {
          const selected = preference.intervalMinutes === minutes;
          return (
            <Pressable
              key={minutes}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              disabled={preference.active}
              onPress={() =>
                void save({ ...preference, intervalMinutes: minutes })
              }
              style={({ pressed }) => [
                styles.choice,
                {
                  backgroundColor: selected
                    ? colors.primary
                    : colors.background,
                  borderColor: selected ? colors.primary : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <AppText
                style={{
                  color: selected ? '#FFFFFF' : colors.text,
                  fontWeight: '700',
                }}
              >
                {minutes} minutes
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {preference.active ? (
        <View style={styles.timer}>
          <AppText style={{ color: colors.muted }}>
            {remainingMs === 0
              ? 'Spacing goal reached'
              : 'Time until your goal'}
          </AppText>
          <AppText variant="title" style={{ color: colors.primary }}>
            {remainingMs === 0
              ? 'Ready'
              : `${remainingMinutes}:${String(remainingSeconds).padStart(2, '0')}`}
          </AppText>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: elapsedRatio * 100 }}
            style={[styles.track, { backgroundColor: colors.background }]}
          >
            <View
              style={[
                styles.progress,
                {
                  backgroundColor: colors.primary,
                  width: `${elapsedRatio * 100}%`,
                },
              ]}
            />
          </View>
          <AppText style={{ color: colors.muted }}>
            Logging a cigarette resets the countdown.
          </AppText>
          <AppButton
            label="Stop spacing timer"
            icon="stop-circle-outline"
            onPress={() => void save({ ...preference, active: false })}
          />
        </View>
      ) : (
        <AppButton
          label="Start spacing timer"
          icon="timer-outline"
          onPress={() =>
            void save({
              ...preference,
              active: true,
              startedAt: new Date().toISOString(),
            })
          }
        />
      )}

      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
      {preference.active && !notificationError && deviceAlerts.isError ? (
        <AppText style={{ color: colors.muted }}>
          Could not check device alerts. The countdown will still work in Home.
        </AppText>
      ) : preference.active && !notificationError && deviceAlerts.isLoading ? (
        <AppText style={{ color: colors.muted }}>
          Checking device reminder settings…
        </AppText>
      ) : preference.active && !notificationError && !deviceAlerts.enabled ? (
        <AppText style={{ color: colors.muted }}>
          Turn on device alerts in Coffee Mode to get a phone reminder.
        </AppText>
      ) : preference.active &&
        !notificationError &&
        deviceAlerts.permission !== 'granted' ? (
        <AppText style={{ color: colors.muted }}>
          Allow notifications in device settings to get a phone reminder.
        </AppText>
      ) : preference.active ? (
        <AppText style={{ color: colors.muted }}>
          A phone reminder is scheduled for the end of this interval.
        </AppText>
      ) : null}
      {notificationError ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {notificationError}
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
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  headingText: {
    flex: 1,
    gap: spacing.xs,
  },
  icon: {
    alignItems: 'center',
    borderRadius: 14,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  choices: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  choice: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  timer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  track: {
    borderRadius: 8,
    height: 10,
    overflow: 'hidden',
    width: '100%',
  },
  progress: {
    borderRadius: 8,
    height: '100%',
  },
});
