import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  getDeviceNotificationsEnabled,
  setDeviceNotificationsEnabled,
  synchronizePaceSpacingNotification,
} from '../src/features/coffee/coffee-notifications';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  getPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('scheduled-id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);

describe('shared device notification preference storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('migrates an existing Coffee alert preference without changing its value', async () => {
    getItem.mockResolvedValueOnce(null).mockResolvedValueOnce('true');
    setItem.mockResolvedValueOnce(undefined);

    await expect(getDeviceNotificationsEnabled('user-1')).resolves.toBe(true);
    expect(getItem).toHaveBeenNthCalledWith(
      1,
      'device-notifications-enabled:user-1',
    );
    expect(getItem).toHaveBeenNthCalledWith(
      2,
      'coffee-notifications-enabled:user-1',
    );
    expect(setItem).toHaveBeenCalledWith(
      'device-notifications-enabled:user-1',
      'true',
    );
  });

  it('uses a current preference without reading the legacy key', async () => {
    getItem.mockResolvedValueOnce('false');

    await expect(getDeviceNotificationsEnabled('user-2')).resolves.toBe(false);
    expect(getItem).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('writes the shared preference by account ID', async () => {
    setItem.mockResolvedValueOnce(undefined);

    await setDeviceNotificationsEnabled('user-3', false);

    expect(setItem).toHaveBeenCalledWith(
      'device-notifications-enabled:user-3',
      'false',
    );
  });
});

describe('cigarette spacing device reminder', () => {
  const getAllScheduled = jest.mocked(
    Notifications.getAllScheduledNotificationsAsync,
  );
  const getPermissions = jest.mocked(Notifications.getPermissionsAsync);
  const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
  const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync);

  beforeEach(() => {
    jest.clearAllMocks();
    getAllScheduled.mockResolvedValue([]);
    getPermissions.mockResolvedValue({
      granted: true,
      canAskAgain: true,
      expires: 'never',
      status: Notifications.PermissionStatus.GRANTED,
    });
    schedule.mockResolvedValue('scheduled-id');
    cancel.mockResolvedValue(undefined);
  });

  it('schedules one reminder for an enabled 20-minute interval', async () => {
    const deadline = new Date(Date.now() + 20 * 60_000);

    await expect(
      synchronizePaceSpacingNotification('user-1', deadline, 20, true),
    ).resolves.toBe(true);

    expect(schedule).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({
          title: 'Spacing goal reached',
          body: 'Your 20-minute spacing reminder is ready.',
          data: expect.objectContaining({
            feature: 'cigarette-spacing',
            userId: 'user-1',
            endsAt: deadline.toISOString(),
          }),
        }),
        trigger: expect.objectContaining({ date: deadline }),
      }),
    );
  });

  it('cancels an old reminder when the timer is disabled', async () => {
    getAllScheduled.mockResolvedValueOnce([
      {
        identifier: 'old-spacing-reminder',
        content: {
          title: 'Spacing goal reached',
          data: {
            feature: 'cigarette-spacing',
            userId: 'user-2',
            endsAt: new Date(Date.now() + 5 * 60_000).toISOString(),
          },
        },
      } as unknown as Notifications.NotificationRequest,
    ]);

    await expect(
      synchronizePaceSpacingNotification('user-2', null, 15, false),
    ).resolves.toBe(false);

    expect(cancel).toHaveBeenCalledWith('old-spacing-reminder');
    expect(schedule).not.toHaveBeenCalled();
  });
});
