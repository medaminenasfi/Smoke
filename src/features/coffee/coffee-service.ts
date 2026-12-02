import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from '@/types/database.types';

import { getCoffeeOperationMessage } from './coffee-validation';

type CoffeeClient = SupabaseClient<Database>;
type CoffeeTimerRow = Database['public']['Tables']['coffee_timers']['Row'];

export type CoffeeTimer = Omit<CoffeeTimerRow, 'rule_type' | 'status'> & {
  rule_type: 'time' | 'count';
  status: 'active' | 'paused' | 'stopped' | 'completed';
};

export type CoffeeTimerSnapshot = {
  timer: CoffeeTimer | null;
  smokeCount: number;
};

export type CoffeeTimerAction =
  | {
      action: 'start';
      name: string | null;
      ruleType: 'time' | 'count';
      ruleValue: number;
    }
  | {
      action: 'pause' | 'resume' | 'reset' | 'stop';
      timerId: string;
    };

export async function getCoffeeTimer(
  client: CoffeeClient,
  userId: string,
): Promise<CoffeeTimerSnapshot> {
  const { data, error } = await client
    .from('coffee_timers')
    .select(
      'id, user_id, name, rule_type, rule_value, baseline_smoke_count, counted_before_pause, remaining_seconds, started_at, ends_at, status, paused_at, created_at',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(getCoffeeOperationMessage(error, 'load timer'));
  }
  if (!data) {
    return { timer: null, smokeCount: 0 };
  }

  const timer = parseCoffeeTimer(data);
  if (timer.status !== 'active' || timer.rule_type !== 'count') {
    return { timer, smokeCount: 0 };
  }

  const countResult = await client
    .from('smoke_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (countResult.error) {
    throw new Error(getCoffeeOperationMessage(countResult.error, 'load timer'));
  }
  if (countResult.count === null) {
    throw new Error('Could not load cigarette progress for the Coffee timer.');
  }

  return { timer, smokeCount: countResult.count };
}

export async function coffeeTimerAction(
  client: CoffeeClient,
  input: CoffeeTimerAction,
): Promise<CoffeeTimer> {
  const args =
    input.action === 'start'
      ? {
          p_action: input.action,
          p_name: input.name ?? undefined,
          p_rule_type: input.ruleType,
          p_rule_value: input.ruleValue,
        }
      : { p_action: input.action, p_timer_id: input.timerId };

  const { data, error } = await client.rpc('coffee_timer_action', args);
  if (error) {
    throw new Error(getCoffeeOperationMessage(error, `${input.action} timer`));
  }

  if (!isRecord(data) || !isRecord(data.timer)) {
    throw new Error('The server returned an invalid Coffee timer response.');
  }

  return parseCoffeeTimer(data.timer);
}

export function isCoffeeTimerCompleted(response: Json): boolean {
  return isRecord(response) && response.coffee_timer_completed === true;
}

export function getTimeRemainingSeconds(endsAt: string, nowMs: number): number {
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(endMs) || !Number.isFinite(nowMs)) {
    throw new Error('Could not calculate the Coffee timer deadline.');
  }
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function parseCoffeeTimer(value: unknown): CoffeeTimer {
  if (!isRecord(value)) {
    throw new Error('The server returned an invalid Coffee timer.');
  }

  const id = value.id;
  const userId = value.user_id;
  const name = value.name;
  const ruleType = value.rule_type;
  const ruleValue = value.rule_value;
  const baselineSmokeCount = value.baseline_smoke_count;
  const countedBeforePause = value.counted_before_pause;
  const remainingSeconds = value.remaining_seconds;
  const startedAt = value.started_at;
  const endsAt = value.ends_at;
  const status = value.status;
  const pausedAt = value.paused_at;
  const createdAt = value.created_at;
  if (
    typeof id !== 'string' ||
    typeof userId !== 'string' ||
    (name !== null && typeof name !== 'string') ||
    (ruleType !== 'time' && ruleType !== 'count') ||
    typeof ruleValue !== 'number' ||
    !Number.isSafeInteger(ruleValue) ||
    typeof baselineSmokeCount !== 'number' ||
    !Number.isSafeInteger(baselineSmokeCount) ||
    typeof countedBeforePause !== 'number' ||
    !Number.isSafeInteger(countedBeforePause) ||
    (remainingSeconds !== null &&
      (typeof remainingSeconds !== 'number' ||
        !Number.isSafeInteger(remainingSeconds))) ||
    !isTimestamp(startedAt) ||
    (endsAt !== null && !isTimestamp(endsAt)) ||
    (pausedAt !== null && !isTimestamp(pausedAt)) ||
    !isTimestamp(createdAt) ||
    (status !== 'active' &&
      status !== 'paused' &&
      status !== 'stopped' &&
      status !== 'completed')
  ) {
    throw new Error('The server returned an invalid Coffee timer.');
  }

  return {
    id,
    user_id: userId,
    name,
    rule_type: ruleType,
    rule_value: ruleValue,
    baseline_smoke_count: baselineSmokeCount,
    counted_before_pause: countedBeforePause,
    remaining_seconds: remainingSeconds,
    started_at: startedAt,
    ends_at: endsAt,
    status,
    paused_at: pausedAt,
    created_at: createdAt,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}
