import {
  formatTurboTimeRemaining,
  getTurboSettingsError,
  isTurboStarted,
  parseTurboSettings,
} from '../src/features/turbo/turbo-service';
import { validateTurboSettings } from '../src/features/turbo/turbo-validation';

describe('Turbo settings validation', () => {
  it('accepts supported whole-number settings at their bounds', () => {
    expect(
      validateTurboSettings({
        limit: '1',
        windowMinutes: '1440',
        cooldownMinutes: '10080',
      }),
    ).toEqual({
      ok: true,
      value: { limit: 1, windowMinutes: 1440, cooldownMinutes: 10080 },
    });
  });

  it.each([
    ['0', '60', '45'],
    ['3.5', '60', '45'],
    ['101', '60', '45'],
    ['3', '1441', '45'],
    ['3', '60', '10081'],
  ])('rejects invalid settings %s/%s/%s', (limit, windowMinutes, cooldown) => {
    const result = validateTurboSettings({
      limit,
      windowMinutes,
      cooldownMinutes: cooldown,
    });
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.errors).length).toBeGreaterThan(0);
  });
});

describe('Turbo server values and status', () => {
  it('explains when Turbo settings migrations are missing', () => {
    expect(
      getTurboSettingsError({
        code: 'PGRST202',
        message: 'Could not find the function public.update_turbo_settings',
      }),
    ).toMatch(/apply the latest Supabase migrations/i);
  });

  it('rejects malformed saved settings', () => {
    expect(() =>
      parseTurboSettings({
        turbo_limit: 0,
        turbo_window_minutes: 60,
        turbo_cooldown_minutes: 45,
      }),
    ).toThrow('invalid Turbo settings');
  });

  it('only announces a newly started Turbo event', () => {
    expect(isTurboStarted({ turbo_started: true })).toBe(true);
    expect(isTurboStarted({ turbo_started: false, duplicate: true })).toBe(
      false,
    );
  });

  it.each([
    [0, 'less than a minute'],
    [61, '2 min'],
    [3600, '1 hr'],
    [3661, '1 hr 2 min'],
  ])('formats %i cooldown seconds as %s', (seconds, expected) => {
    expect(formatTurboTimeRemaining(seconds)).toBe(expected);
  });
});
