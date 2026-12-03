import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  alertCoffeeTimerDeadlineOnce,
  cancelDeviceNotificationsForUser,
  getDeviceNotificationPermission,
  synchronizeCoffeeNotification,
} from './coffee-notifications';
import { useDeviceNotificationPreference } from './use-device-notification-preference';
import { useCoffeeTimer } from './use-coffee-queries';

export function useCoffeeTimerLifecycle() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const timerQuery = useCoffeeTimer();
  const refetchTimer = timerQuery.refetch;
  const notificationPreference = useDeviceNotificationPreference();
  const previousAppState = useRef(AppState.currentState);
  const lastSyncError = useRef<string | null>(null);
  const [activeRevision, setActiveRevision] = useState(0);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      const becameActive =
        previousAppState.current !== 'active' && nextState === 'active';
      previousAppState.current = nextState;
      if (becameActive) {
        setActiveRevision((revision) => revision + 1);
        void refetchTimer();
        void queryClient.invalidateQueries({
          queryKey: ['dashboard-summary', userId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['device-notification-permission', userId],
        });
      }
    });

    return () => subscription.remove();
  }, [queryClient, refetchTimer, userId]);

  useEffect(() => {
    if (
      !userId ||
      timerQuery.isPending ||
      timerQuery.isError ||
      notificationPreference.isLoading ||
      notificationPreference.isError
    ) {
      return;
    }

    let isCurrent = true;
    const synchronize = async () => {
      try {
        await synchronizeCoffeeNotification(
          userId,
          timerQuery.data?.timer ?? null,
          notificationPreference.enabled,
        );
        lastSyncError.current = null;
      } catch {
        if (isCurrent && lastSyncError.current !== userId) {
          lastSyncError.current = userId;
          Alert.alert(
            'Timer notifications unavailable',
            'Your timer remains saved, but its notification could not be updated. Check device notification settings and reopen Coffee Mode.',
          );
        }
      }
    };

    void synchronize();
    return () => {
      isCurrent = false;
    };
  }, [
    activeRevision,
    timerQuery.data,
    timerQuery.dataUpdatedAt,
    timerQuery.isError,
    timerQuery.isPending,
    notificationPreference.enabled,
    notificationPreference.isError,
    notificationPreference.isLoading,
    userId,
  ]);

  useEffect(() => {
    const timer = timerQuery.data?.timer;
    if (
      !userId ||
      timerQuery.isPending ||
      timerQuery.isError ||
      notificationPreference.isLoading ||
      notificationPreference.isError ||
      Platform.OS === 'web' ||
      timer?.status !== 'active' ||
      timer.rule_type !== 'time' ||
      !timer.ends_at
    ) {
      return;
    }

    const endsAt = timer.ends_at;
    let isCurrent = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const scheduleFallbackAlert = async () => {
      const nativePermission =
        notificationPreference.enabled &&
        (await getDeviceNotificationPermission()) === 'granted';
      if (!isCurrent || nativePermission) {
        return;
      }

      const delay = Math.max(0, Date.parse(endsAt) - Date.now());
      timeout = setTimeout(() => {
        if (isCurrent && AppState.currentState === 'active') {
          void alertCoffeeTimerDeadlineOnce(userId, timer).catch(() => {
            Alert.alert(
              'Coffee timer complete',
              'Your time goal has ended. Open Coffee Mode to see its status.',
            );
          });
        }
      }, delay);
    };

    void scheduleFallbackAlert().catch(() => {
      if (isCurrent) {
        Alert.alert(
          'Coffee timer alert unavailable',
          'Your timer remains saved. Open Coffee Mode to check its status.',
        );
      }
    });

    return () => {
      isCurrent = false;
      if (timeout) {
        clearTimeout(timeout);
      }
    };
  }, [
    activeRevision,
    timerQuery.data,
    timerQuery.dataUpdatedAt,
    timerQuery.isError,
    timerQuery.isPending,
    notificationPreference.enabled,
    notificationPreference.isError,
    notificationPreference.isLoading,
    userId,
  ]);

  useEffect(
    () => () => {
      if (userId) {
        void cancelDeviceNotificationsForUser(userId).catch((error: unknown) =>
          console.error(
            'Could not cancel Coffee timer notifications after sign-out.',
            error,
          ),
        );
      }
    },
    [userId],
  );
}
