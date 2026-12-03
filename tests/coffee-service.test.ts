import {
  getTimeRemainingSeconds,
  isCoffeeTimerCompleted,
  parseCoffeeTimer,
} from '../src/features/coffee/coffee-service';
import {
  MAX_COFFEE_TIMER_COUNT,
  MAX_COFFEE_TIMER_MINUTES,
  getCoffeeOperationMessage,
  validateCoffeeTimerDraft,
} from '../src/features/coffee/coffee-validation';

const validTimer = {
  id: 'a1000000-0000-4000-8000-000000000001',
  user_id: 'b1000000-0000-4000-8000-000000000001',
  name: 'Coffee break',
  rule_type: 'time',
  rule_value: 20,
  baseline_smoke_count: 4,
  counted_before_pause: 0,
  remaining_seconds: null,
  started_at: '2026-12-01T10:00:00.000Z',
  ends_at: '2026-12-01T10:20:00.000Z',
  status: 'active',
  paused_at: null,
  created_at: '2026-12-01T10:00:00.000Z',
};

describe('Coffee timer draft validation', () => {
  it('accepts positive integer goals and optional blank names', () => {
    expect(
      validateCoffeeTimerDraft({
        name: ' ',
        ruleType: 'time',
        ruleValue: String(MAX_COFFEE_TIMER_MINUTES),
      }),
    ).toEqual({
      ok: true,
      value: {
        name: null,
        ruleType: 'time',
        ruleValue: MAX_COFFEE_TIMER_MINUTES,
      },
    });
    expect(
      validateCoffeeTimerDraft({
        name: 'Three-cigarette goal',
        ruleType: 'count',
        ruleValue: String(MAX_COFFEE_TIMER_COUNT),
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Three-cigarette goal',
        ruleType: 'count',
        ruleValue: MAX_COFFEE_TIMER_COUNT,
      },
    });
  });

  it.each(['', '0', '-1', '1.5', '1e2', '2147483648'])(
    'rejects invalid cigarette goals (%s)',
    (ruleValue) => {
      expect(
        validateCoffeeTimerDraft({
          name: '',
          ruleType: 'count',
          ruleValue,
        }).ok,
      ).toBe(false);
    },
  );

  it('rejects time goals above the database-supported limit and overlong names', () => {
    expect(
      validateCoffeeTimerDraft({
        name: 'x'.repeat(81),
        ruleType: 'time',
        ruleValue: String(MAX_COFFEE_TIMER_MINUTES + 1),
      }),
    ).toMatchObject({
      ok: false,
      errors: {
        name: 'Use a name with no more than 80 characters.',
        ruleValue: 'Enter a positive whole number of minutes.',
      },
    });
  });
});

describe('Coffee timer server responses', () => {
  it('explains when Coffee Mode migrations are missing from the connected database', () => {
    expect(
      getCoffeeOperationMessage(
        {
          code: 'PGRST202',
          message: 'Could not find the function public.coffee_timer_action',
        },
        'start timer',
      ),
    ).toMatch(/apply the latest Supabase migrations/i);

    expect(
      getCoffeeOperationMessage(
        {
          code: 'PGRST205',
          message: 'Could not find the table public.coffee_timers',
        },
        'load timer',
      ),
    ).toMatch(/apply the latest Supabase migrations/i);
  });

  it('parses valid timer data and rejects malformed timestamps or statuses', () => {
    expect(parseCoffeeTimer(validTimer)).toMatchObject({
      id: validTimer.id,
      rule_type: 'time',
      status: 'active',
    });

    expect(() =>
      parseCoffeeTimer({ ...validTimer, ends_at: 'not-a-date' }),
    ).toThrow('invalid Coffee timer');
    expect(() =>
      parseCoffeeTimer({ ...validTimer, status: 'unknown' }),
    ).toThrow('invalid Coffee timer');
  });

  it('only treats an explicit first completion result as a Coffee completion', () => {
    expect(isCoffeeTimerCompleted({ coffee_timer_completed: true })).toBe(true);
    expect(isCoffeeTimerCompleted({ duplicate: true })).toBe(false);
    expect(isCoffeeTimerCompleted({ coffee_timer_completed: false })).toBe(
      false,
    );
  });

  it('calculates elapsed time from the absolute deadline, independent of its timezone offset', () => {
    const now = Date.parse('2026-12-01T09:59:00.000Z');
    expect(getTimeRemainingSeconds('2026-12-01T10:00:00.000Z', now)).toBe(60);
    expect(getTimeRemainingSeconds('2026-12-01T11:00:00.000+01:00', now)).toBe(
      60,
    );
    expect(getTimeRemainingSeconds('2026-12-01T09:58:59.000Z', now)).toBe(0);
  });
});
