import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AndroidImportance,
  type NotificationRequest,
} from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Alert, Platform } from 'react-native';

import type { CoffeeTimer } from './coffee-service';

const PREFERENCE_KEY_PREFIX = 'coffee-notifications-enabled:';
const ALERTED_KEY_PREFIX = 'coffee-notification-alerted:';
const COFFEE_NOTIFICATION_TAG = 'coffee-mode';
const alertedTimerDeadlines = new Set<string>();
const notificationQueues = new Map<string, Promise<void>>();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type CoffeeNotificationPermission = 'granted' | 'denied' | 'unsupported';

export async function getCoffeeNotificationsEnabled(
  userId: string,
): Promise<boolean> {
  const value = await AsyncStorage.getItem(`${PREFERENCE_KEY_PREFIX}${userId}`);
  if (value !== null && value !== 'true' && value !== 'false') {
    throw new Error('Invalid saved Coffee notification preference.');
  }
  return value === 'true';
}

export async function setCoffeeNotificationsEnabled(
  userId: string,
  enabled: boolean,
): Promise<void> {
  await AsyncStorage.setItem(
    `${PREFERENCE_KEY_PREFIX}${userId}`,
    String(enabled),
  );
}

export async function requestCoffeeNotificationPermission(): Promise<CoffeeNotificationPermission> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Coffee timer',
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

export async function hasCoffeeNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  const permissions = await Notifications.getPermissionsAsync();
  return permissions.granted;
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

export function cancelCoffeeNotificationsForUser(
  userId: string,
): Promise<void> {
  return queueUserNotificationUpdate(userId, async () => {
    if (Platform.OS === 'web') {
      return;
    }
    await cancelNotifications(await getCoffeeNotificationsForUser(userId));
  });
}

function queueUserNotificationUpdate(
  userId: string,
  operation: () => Promise<void>,
): Promise<void> {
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

  const notifications = await getCoffeeNotificationsForUser(userId);
  const endsAt = timer?.ends_at ? Date.parse(timer.ends_at) : NaN;
  const canSchedule =
    enabled &&
    timer?.status === 'active' &&
    timer.rule_type === 'time' &&
    Number.isFinite(endsAt) &&
    endsAt > Date.now();
  const permission = canSchedule
    ? await Notifications.getPermissionsAsync()
    : null;

  if (!canSchedule || !permission?.granted) {
    await cancelNotifications(notifications);
    return;
  }

  const desiredEnd = new Date(endsAt).toISOString();
  const matching = notifications.filter(
    (notification) =>
      notification.content.data?.timerId === timer.id &&
      notification.content.data?.endsAt === desiredEnd,
  );
  const keepId = matching[0]?.identifier;
  await cancelNotifications(
    notifications.filter((notification) => notification.identifier !== keepId),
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

async function getCoffeeNotificationsForUser(userId: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.filter(
    (notification) =>
      notification.content.data?.feature === COFFEE_NOTIFICATION_TAG &&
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
