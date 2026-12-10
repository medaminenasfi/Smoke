import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AndroidImportance,
  type NotificationRequest,
} from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Alert, Platform } from 'react-native';

import type { CoffeeTimer } from './coffee-service';
import {
  parseDeviceNotificationPreference,
  shouldScheduleDeviceNotification,
  type DeviceNotificationPermission,
} from './notification-policy';

const PREFERENCE_KEY_PREFIX = 'device-notifications-enabled:';
const LEGACY_PREFERENCE_KEY_PREFIX = 'coffee-notifications-enabled:';
const ALERTED_KEY_PREFIX = 'coffee-notification-alerted:';
const COFFEE_NOTIFICATION_TAG = 'coffee-mode';
const TURBO_NOTIFICATION_TAG = 'turbo-mode';
const SPACING_NOTIFICATION_TAG = 'cigarette-spacing';
const alertedTimerDeadlines = new Set<string>();
const notificationQueues = new Map<string, Promise<unknown>>();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type { DeviceNotificationPermission } from './notification-policy';

export async function getDeviceNotificationsEnabled(
  userId: string,
): Promise<boolean> {
  const preferenceKey = `${PREFERENCE_KEY_PREFIX}${userId}`;
  const savedValue = await AsyncStorage.getItem(preferenceKey);
  if (savedValue !== null) {
    return parseDeviceNotificationPreference(savedValue);
  }

  const legacyValue = await AsyncStorage.getItem(
    `${LEGACY_PREFERENCE_KEY_PREFIX}${userId}`,
  );
  const enabled = parseDeviceNotificationPreference(legacyValue);
  if (legacyValue !== null) {
    await AsyncStorage.setItem(preferenceKey, String(enabled));
  }
  return enabled;
}

export async function setDeviceNotificationsEnabled(
  userId: string,
  enabled: boolean,
): Promise<void> {
  await AsyncStorage.setItem(
    `${PREFERENCE_KEY_PREFIX}${userId}`,
    String(enabled),
  );
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotificationPermission> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Smoke Tracker alerts',
      importance: AndroidImportance.DEFAULT,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return 'granted';
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted ? 'granted' : 'denied';
}

export async function getDeviceNotificationPermission(): Promise<DeviceNotificationPermission> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }
  const permissions = await Notifications.getPermissionsAsync();
  return permissions.granted ? 'granted' : 'denied';
}

export async function alertCoffeeTimerDeadlineOnce(
  userId: string,
  timer: CoffeeTimer,
): Promise<void> {
  if (Platform.OS === 'web' || !timer.ends_at) {
    return;
  }

  const key = `${userId}:${timer.id}:${timer.ends_at}`;
  if (alertedTimerDeadlines.has(key)) {
    return;
  }
  const storageKey = `${ALERTED_KEY_PREFIX}${userId}`;
  if ((await AsyncStorage.getItem(storageKey)) === key) {
    alertedTimerDeadlines.add(key);
    return;
  }

  alertedTimerDeadlines.add(key);
  try {
    await AsyncStorage.setItem(storageKey, key);
    Alert.alert('Coffee timer complete', 'Your time goal has ended.');
  } catch (error) {
    alertedTimerDeadlines.delete(key);
    throw error;
  }
}

export function synchronizeCoffeeNotification(
  userId: string,
  timer: CoffeeTimer | null,
  enabled: boolean,
): Promise<void> {
  return queueUserNotificationUpdate(userId, () =>
    reconcileCoffeeNotification(userId, timer, enabled),
  );
}

export function scheduleTurboWarningNotification(
  userId: string,
  smokeLogId: string,
): Promise<boolean> {
  return queueUserNotificationUpdate(userId, async () => {
    const enabled = await getDeviceNotificationsEnabled(userId);
    const permission = await getDeviceNotificationPermission();
    if (!shouldScheduleDeviceNotification(Platform.OS, enabled, permission)) {
      return false;
    }

    const notifications = await getDeviceNotificationsForUser(userId);
    if (
      notifications.some(
        (notification) =>
          notification.content.data?.feature === TURBO_NOTIFICATION_TAG &&
          notification.content.data?.smokeLogId === smokeLogId,
      )
    ) {
      return true;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Turbo Mode started',
        body: 'Your recent cigarette count reached your selected threshold. You can keep logging as usual.',
        data: { feature: TURBO_NOTIFICATION_TAG, smokeLogId, userId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 1_000),
      },
    });
    return true;
  });
}

export function synchronizePaceSpacingNotification(
  userId: string,
  deadline: Date | null,
  intervalMinutes: 15 | 20,
  enabled: boolean,
): Promise<boolean> {
  return queueUserNotificationUpdate(userId, async () => {
    if (Platform.OS === 'web') return false;

    const notifications = await getDeviceNotificationsForUser(userId);
    const spacingNotifications = notifications.filter(
      (notification) =>
        notification.content.data?.feature === SPACING_NOTIFICATION_TAG,
    );
    if (!enabled || !deadline || deadline.getTime() <= Date.now()) {
      await cancelNotifications(spacingNotifications);
      return false;
    }

    const permission = await getDeviceNotificationPermission();
    if (!shouldScheduleDeviceNotification(Platform.OS, enabled, permission)) {
      await cancelNotifications(spacingNotifications);
      return false;
    }

    const endsAt = deadline.toISOString();
    const matching = spacingNotifications.filter(
      (notification) => notification.content.data?.endsAt === endsAt,
    );
    const keepId = matching[0]?.identifier;
    await cancelNotifications(
      spacingNotifications.filter(
        (notification) => notification.identifier !== keepId,
      ),
    );
    if (keepId) return true;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Spacing goal reached',
        body: `Your ${intervalMinutes}-minute spacing reminder is ready.`,
        data: { feature: SPACING_NOTIFICATION_TAG, userId, endsAt },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: deadline,
      },
    });
    return true;
  });
}

export function cancelDeviceNotificationsForUser(
  userId: string,
): Promise<void> {
  return queueUserNotificationUpdate(userId, async () => {
    if (Platform.OS === 'web') {
      return;
    }
    await cancelNotifications(await getDeviceNotificationsForUser(userId));
  });
}

function queueUserNotificationUpdate<T>(
  userId: string,
  operation: () => Promise<T>,
): Promise<T> {
  const previous = notificationQueues.get(userId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(operation);
  notificationQueues.set(userId, current);
  return current.finally(() => {
    if (notificationQueues.get(userId) === current) {
      notificationQueues.delete(userId);
    }
  });
}

async function reconcileCoffeeNotification(
  userId: string,
  timer: CoffeeTimer | null,
  enabled: boolean,
): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const notifications = await getDeviceNotificationsForUser(userId);
  const coffeeNotifications = notifications.filter(
    (notification) =>
      notification.content.data?.feature === COFFEE_NOTIFICATION_TAG,
  );
  if (!enabled) {
    await cancelNotifications(notifications);
    return;
  }

  const endsAt = timer?.ends_at ? Date.parse(timer.ends_at) : NaN;
  const canSchedule =
    timer?.status === 'active' &&
    timer.rule_type === 'time' &&
    Number.isFinite(endsAt) &&
    endsAt > Date.now();
  const permission = canSchedule
    ? await getDeviceNotificationPermission()
    : null;

  if (
    !canSchedule ||
    !shouldScheduleDeviceNotification(
      Platform.OS,
      enabled,
      permission ?? 'denied',
    )
  ) {
    await cancelNotifications(coffeeNotifications);
    return;
  }

  const desiredEnd = new Date(endsAt).toISOString();
  const matching = coffeeNotifications.filter(
    (notification) =>
      notification.content.data?.timerId === timer.id &&
      notification.content.data?.endsAt === desiredEnd,
  );
  const keepId = matching[0]?.identifier;
  await cancelNotifications(
    coffeeNotifications.filter(
      (notification) => notification.identifier !== keepId,
    ),
  );

  if (keepId) {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Coffee timer complete',
      body: 'Your Coffee Mode timer has ended.',
      data: {
        feature: COFFEE_NOTIFICATION_TAG,
        userId,
        timerId: timer.id,
        endsAt: desiredEnd,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(endsAt),
    },
  });
}

async function getDeviceNotificationsForUser(userId: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.filter(
    (notification) =>
      (notification.content.data?.feature === COFFEE_NOTIFICATION_TAG ||
        notification.content.data?.feature === TURBO_NOTIFICATION_TAG ||
        notification.content.data?.feature === SPACING_NOTIFICATION_TAG) &&
      notification.content.data?.userId === userId,
  );
}

async function cancelNotifications(
  notifications: NotificationRequest[],
): Promise<void> {
  for (const notification of notifications) {
    await Notifications.cancelScheduledNotificationAsync(
      notification.identifier,
    );
  }
}
