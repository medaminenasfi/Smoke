import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

import { getSmokeOperationMessage } from './smoke-validation';

type SmokeClient = SupabaseClient<Database>;

export type DashboardSummary = {
  timezone: string;
  todayCount: number;
  lastSmokedAt: string | null;
  turboSettings: {
    limit: number;
    windowMinutes: number;
    cooldownMinutes: number;
  };
  turboWindowCount: number;
  activeTurbo: {
    cooldownEndsAt: string;
    cigaretteCount: number;
  } | null;
  coffeeTimer: {
    endsAt: string | null;
    name: string | null;
    pausedAt: string | null;
    remainingSeconds: number | null;
    ruleType: string;
    ruleValue: number;
    status: string;
  } | null;
};

export type SmokeHistoryItem = {
  id: string;
  packId: string | null;
  brandId: string | null;
  sourceType: string;
  smokedAt: string;
  isTurbo: boolean;
};

export type SmokeHistoryCursor = {
  id: string;
  smokedAt: string;
};

export const SMOKE_HISTORY_PAGE_SIZE = 20;

export async function getDashboardSummary(
  client: SmokeClient,
  userId: string,
  now: Date = new Date(),
): Promise<DashboardSummary> {
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select(
      'timezone, turbo_limit, turbo_window_minutes, turbo_cooldown_minutes',
    )
    .eq('id', userId)
    .single();

  if (profileError || !profile) {
    throw new Error(getSmokeOperationMessage(profileError, 'load dashboard'));
  }

  const today = formatLocalDate(now, profile.timezone);
  const windowStart = new Date(
    now.getTime() - profile.turbo_window_minutes * 60_000,
  ).toISOString();
  const [dailyResult, latestResult, turboResult, coffeeResult, windowResult] =
    await Promise.all([
      client
        .from('daily_smoke_stats')
        .select('cigarette_count')
        .eq('user_id', userId)
        .eq('day', today)
        .maybeSingle(),
      client
        .from('smoke_logs')
        .select('smoked_at')
        .eq('user_id', userId)
        .order('smoked_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('turbo_events')
        .select('cooldown_ends_at, cigarette_count')
        .eq('user_id', userId)
        .gt('cooldown_ends_at', now.toISOString())
        .order('cooldown_ends_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('coffee_timers')
        .select(
          'ends_at, name, paused_at, remaining_seconds, rule_type, rule_value, status',
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('smoke_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('smoked_at', windowStart),
    ]);

  const queryError =
    dailyResult.error ??
    latestResult.error ??
    turboResult.error ??
    coffeeResult.error ??
    windowResult.error;
  if (queryError) {
    throw new Error(getSmokeOperationMessage(queryError, 'load dashboard'));
  }

  return {
    timezone: profile.timezone,
    todayCount: dailyResult.data?.cigarette_count ?? 0,
    lastSmokedAt: latestResult.data?.smoked_at ?? null,
    turboSettings: {
      limit: profile.turbo_limit,
      windowMinutes: profile.turbo_window_minutes,
      cooldownMinutes: profile.turbo_cooldown_minutes,
    },
    turboWindowCount: windowResult.count ?? 0,
    activeTurbo: turboResult.data
      ? {
          cooldownEndsAt: turboResult.data.cooldown_ends_at,
          cigaretteCount: turboResult.data.cigarette_count,
        }
      : null,
    coffeeTimer: coffeeResult.data
      ? {
          endsAt: coffeeResult.data.ends_at,
          name: coffeeResult.data.name,
          pausedAt: coffeeResult.data.paused_at,
          remainingSeconds: coffeeResult.data.remaining_seconds,
          ruleType: coffeeResult.data.rule_type,
          ruleValue: coffeeResult.data.rule_value,
          status: coffeeResult.data.status,
        }
      : null,
  };
}

export async function listSmokeHistory(
  client: SmokeClient,
  userId: string,
  cursor: SmokeHistoryCursor | null,
): Promise<SmokeHistoryItem[]> {
  let query = client
    .from('smoke_logs')
    .select('id, pack_id, brand_id, source_type, smoked_at, is_turbo')
    .eq('user_id', userId)
    .order('smoked_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(SMOKE_HISTORY_PAGE_SIZE);

  if (cursor) {
    query = query.or(
      `smoked_at.lt.${cursor.smokedAt},and(smoked_at.eq.${cursor.smokedAt},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(getSmokeOperationMessage(error, 'load smoke history'));
  }

  return data.map((item) => ({
    id: item.id,
    packId: item.pack_id,
    brandId: item.brand_id,
    sourceType: item.source_type,
    smokedAt: item.smoked_at,
    isTurbo: item.is_turbo,
  }));
}

export async function logCigarette(
  client: SmokeClient,
  requestId: string,
  source:
    | { type: 'pack'; packId: string }
    | { type: 'friend'; brandId: string | null },
): Promise<Database['public']['Functions']['log_cigarette']['Returns']> {
  const { data, error } =
    source.type === 'pack'
      ? await client.rpc('log_cigarette', {
          p_request_id: requestId,
          p_pack_id: source.packId,
        })
      : await client.rpc(
          'log_friend_cigarette',
          source.brandId === null
            ? { p_request_id: requestId }
            : { p_request_id: requestId, p_brand_id: source.brandId },
        );

  if (error) {
    throw new Error(getSmokeOperationMessage(error, 'record cigarette'));
  }

  return data;
}

export function formatLocalDate(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: timezone,
    year: 'numeric',
  }).formatToParts(date);
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((item) => item.type === type)?.value;
  const year = part('year');
  const month = part('month');
  const day = part('day');

  if (!year || !month || !day) {
    throw new Error('Could not determine today in your time zone.');
  }

  return `${year}-${month}-${day}`;
}

export function formatElapsedSince(timestamp: string, now: Date): string {
  const timestampMs = new Date(timestamp).getTime();
  if (!Number.isFinite(timestampMs)) {
    return 'Unknown time';
  }

  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - timestampMs) / 60_000),
  );

  if (elapsedMinutes < 1) {
    return 'Just now';
  }
  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} min ago`;
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) {
    return `${elapsedHours} hr${elapsedHours === 1 ? '' : 's'} ago`;
  }

  const elapsedDays = Math.floor(elapsedHours / 24);
  return `${elapsedDays} day${elapsedDays === 1 ? '' : 's'} ago`;
}
