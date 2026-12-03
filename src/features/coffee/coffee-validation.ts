export type CoffeeRuleType = 'time' | 'count';

export type CoffeeTimerDraft = {
  name: string;
  ruleType: CoffeeRuleType;
  ruleValue: string;
};

export type CoffeeTimerDraftErrors = Partial<
  Record<'name' | 'ruleValue', string>
>;

export type CoffeeTimerDraftResult =
  | {
      ok: true;
      value: {
        name: string | null;
        ruleType: CoffeeRuleType;
        ruleValue: number;
      };
    }
  | { ok: false; errors: CoffeeTimerDraftErrors };

export const MAX_COFFEE_TIMER_MINUTES = 35_791_394;
export const MAX_COFFEE_TIMER_COUNT = 2_147_483_647;

export function validateCoffeeTimerDraft(
  draft: CoffeeTimerDraft,
): CoffeeTimerDraftResult {
  const errors: CoffeeTimerDraftErrors = {};
  const name = draft.name.trim();
  if (Array.from(name).length > 80) {
    errors.name = 'Use a name with no more than 80 characters.';
  }

  const valueText = draft.ruleValue.trim();
  const ruleValue = Number(valueText);
  const maxValue =
    draft.ruleType === 'time'
      ? MAX_COFFEE_TIMER_MINUTES
      : MAX_COFFEE_TIMER_COUNT;
  if (
    !/^\d+$/.test(valueText) ||
    !Number.isSafeInteger(ruleValue) ||
    ruleValue <= 0 ||
    ruleValue > maxValue
  ) {
    errors.ruleValue =
      draft.ruleType === 'time'
        ? 'Enter a positive whole number of minutes.'
        : 'Enter a positive whole number of cigarettes.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name || null,
      ruleType: draft.ruleType,
      ruleValue,
    },
  };
}

export function getCoffeeOperationMessage(
  error: unknown,
  action: string,
): string {
  const details =
    typeof error === 'object' && error !== null
      ? (error as {
          code?: unknown;
          hint?: unknown;
          message?: unknown;
          status?: unknown;
        })
      : {};
  const code = typeof details.code === 'string' ? details.code : undefined;
  const message =
    typeof details.message === 'string' ? details.message.toLowerCase() : '';
  const status =
    typeof details.status === 'number' ? details.status : undefined;
  const hint =
    typeof details.hint === 'string' ? details.hint.toLowerCase() : '';
  const detailsText = `${message} ${hint}`;

  if (
    code === '42501' ||
    status === 401 ||
    status === 403 ||
    message.includes('authentication required')
  ) {
    return 'Your session may have expired. Sign in again and retry.';
  }
  if (code === 'P0001' && message.includes('timer not found')) {
    return 'This Coffee timer is no longer available. Refresh and retry.';
  }
  if (
    code === 'P0001' &&
    message.includes('active or paused coffee timer already exists')
  ) {
    return 'Finish or stop your current Coffee timer before starting another.';
  }
  if (
    ((code === 'PGRST202' || code === '42883' || status === 404) &&
      detailsText.includes('coffee_timer_action')) ||
    ((code === 'PGRST205' || code === '42P01') &&
      detailsText.includes('coffee_timers'))
  ) {
    return 'Coffee Mode is not enabled on this database yet. Apply the latest Supabase migrations, then reload the app.';
  }
  if (
    status === 0 ||
    message.includes('fetch') ||
    message.includes('network')
  ) {
    return 'Could not connect to Smoke Tracker. Check your connection and try again.';
  }
  return `Could not ${action}. Please try again.`;
}
