import {
  parseDeviceNotificationPreference,
  shouldScheduleDeviceNotification,
} from '../src/features/coffee/notification-policy';

describe('shared device notification policy', () => {
  it('defaults an unset preference to off and reads saved values', () => {
    expect(parseDeviceNotificationPreference(null)).toBe(false);
    expect(parseDeviceNotificationPreference('true')).toBe(true);
    expect(parseDeviceNotificationPreference('false')).toBe(false);
  });

  it('rejects corrupted saved preferences', () => {
    expect(() => parseDeviceNotificationPreference('enabled')).toThrow(
      'Invalid saved device notification preference',
    );
  });

  it.each([
    ['ios', true, 'granted', true],
    ['android', true, 'denied', false],
    ['ios', false, 'granted', false],
    ['web', true, 'granted', false],
    ['web', true, 'unsupported', false],
  ] as const)(
    'scheduling on %s with preference %s and permission %s is %s',
    (platform, enabled, permission, expected) => {
      expect(
        shouldScheduleDeviceNotification(platform, enabled, permission),
      ).toBe(expected);
    },
  );
});
