import {
  formatElapsedSince,
  formatLocalDate,
} from '../src/features/smoke/smoke-service';
import { getSmokeOperationMessage } from '../src/features/smoke/smoke-validation';

describe('smoke date and time formatting', () => {
  it('uses the profile time zone when determining the local calendar day', () => {
    const instant = new Date('2026-01-02T00:30:00.000Z');

    expect(formatLocalDate(instant, 'Africa/Tunis')).toBe('2026-01-02');
    expect(formatLocalDate(instant, 'America/Los_Angeles')).toBe('2026-01-01');
  });

  it.each([
    ['2026-01-02T12:00:00.000Z', 'Just now'],
    ['2026-01-02T11:15:00.000Z', '45 min ago'],
    ['2026-01-02T09:00:00.000Z', '3 hrs ago'],
    ['2025-12-31T12:00:00.000Z', '2 days ago'],
    ['not-a-date', 'Unknown time'],
  ])('formats %s relative to now', (timestamp, expected) => {
    expect(
      formatElapsedSince(timestamp, new Date('2026-01-02T12:00:00.000Z')),
    ).toBe(expected);
  });
});

describe('smoke operation errors', () => {
  it('explains an empty pack error with a recovery option', () => {
    expect(
      getSmokeOperationMessage(
        Object.assign(new Error('Pack is finished'), { code: 'P0001' }),
        'record cigarette',
      ),
    ).toContain('Choose another active pack');
  });

  it('does not expose internal network errors as saved logs', () => {
    expect(
      getSmokeOperationMessage(
        new Error('Failed to fetch'),
        'record cigarette',
      ),
    ).toContain('Your cigarette was not confirmed');
  });
});
