export type DeviceNotificationPermission = 'granted' | 'denied' | 'unsupported';

export function parseDeviceNotificationPreference(
  value: string | null,
): boolean {
  if (value === null) return false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('Invalid saved device notification preference.');
}

export function shouldScheduleDeviceNotification(
  platform: string,
  enabled: boolean,
  permission: DeviceNotificationPermission,
): boolean {
  return platform !== 'web' && enabled && permission === 'granted';
}

export function isTurboWarning(result: unknown): boolean {
  return (
    typeof result === 'object' &&
    result !== null &&
    !Array.isArray(result) &&
    'turbo_started' in result &&
    result.turbo_started === true
  );
}
