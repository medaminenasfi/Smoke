import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getDeviceNotificationsEnabled,
  setDeviceNotificationsEnabled,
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
  setNotificationHandler: jest.fn(),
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
