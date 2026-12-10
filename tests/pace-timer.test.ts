import {
  getPaceTimerProgress,
  parsePacePreference,
} from '../src/features/smoke/pace-timer';

describe('Home cigarette spacing timer', () => {
  it('loads a saved 20-minute interval', () => {
    expect(
      parsePacePreference({
        active: true,
        intervalMinutes: 20,
        startedAt: '2026-12-04T10:00:00.000Z',
      }),
    ).toEqual({
      active: true,
      intervalMinutes: 20,
      startedAt: '2026-12-04T10:00:00.000Z',
    });
  });

  it('falls back to 15 minutes for unsupported saved intervals', () => {
    expect(
      parsePacePreference({ active: true, intervalMinutes: 30 }),
    ).toMatchObject({ active: true, intervalMinutes: 15 });
  });

  it('counts down from activation and clamps at the goal', () => {
    const preference = {
      active: true,
      intervalMinutes: 15 as const,
      startedAt: '2026-12-04T10:00:00.000Z',
    };
    expect(
      getPaceTimerProgress(
        preference,
        null,
        Date.parse('2026-12-04T10:05:00Z'),
      ),
    ).toEqual({
      deadlineMs: Date.parse('2026-12-04T10:15:00Z'),
      elapsedRatio: 1 / 3,
      remainingMs: 600_000,
    });
    expect(
      getPaceTimerProgress(
        preference,
        null,
        Date.parse('2026-12-04T10:20:00Z'),
      ),
    ).toEqual({
      deadlineMs: Date.parse('2026-12-04T10:15:00Z'),
      elapsedRatio: 1,
      remainingMs: 0,
    });
  });

  it('restarts the spacing target from a newer smoke log', () => {
    const preference = {
      active: true,
      intervalMinutes: 20 as const,
      startedAt: '2026-12-04T10:00:00.000Z',
    };
    expect(
      getPaceTimerProgress(
        preference,
        '2026-12-04T10:12:00.000Z',
        Date.parse('2026-12-04T10:15:00Z'),
      ),
    ).toEqual({
      deadlineMs: Date.parse('2026-12-04T10:32:00Z'),
      elapsedRatio: 0.15,
      remainingMs: 1_020_000,
    });
  });
});
