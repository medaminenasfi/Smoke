import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from '@/types/database.types';

import type { TurboSettings } from './turbo-validation';

type TurboClient = SupabaseClient<Database>;

export async function saveTurboSettings(
  client: TurboClient,
  settings: TurboSettings,
): Promise<TurboSettings> {
  const { data, error } = await client.rpc('update_turbo_settings', {
    p_turbo_limit: settings.limit,
    p_turbo_window_minutes: settings.windowMinutes,
    p_turbo_cooldown_minutes: settings.cooldownMinutes,
  });
  if (error) {
    throw new Error(getTurboSettingsError(error));
  }

  return parseTurboSettings(data);
}

export function parseTurboSettings(value: Json): TurboSettings {
  if (!isRecord(value)) {
    throw new Error('The server returned invalid Turbo settings.');
  }
  const limit = value.turbo_limit;
  const windowMinutes = value.turbo_window_minutes;
  const cooldownMinutes = value.turbo_cooldown_minutes;
  if (
    !isPositiveInteger(limit, 100) ||
    !isPositiveInteger(windowMinutes, 1440) ||
    !isPositiveInteger(cooldownMinutes, 10080)
  ) {
    throw new Error('The server returned invalid Turbo settings.');
  }
  return { limit, windowMinutes, cooldownMinutes };
}

export function isTurboStarted(value: unknown): boolean {
  return isRecord(value) && value.turbo_started === true;
}

export function formatTurboTimeRemaining(seconds: number): string {
  const remaining = Math.max(0, Math.ceil(seconds));
  if (remaining < 60) return 'less than a minute';
  const minutes = Math.ceil(remaining / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

export function getTurboSettingsError(error: unknown): string {
  const details = isRecord(error) ? error : {};
  const code = typeof details.code === 'string' ? details.code : '';
  const message = typeof details.message === 'string' ? details.message : '';
  const hint = typeof details.hint === 'string' ? details.hint : '';
  const status =
    typeof details.status === 'number' ? details.status : undefined;
  if (code === '42501' || status === 401 || status === 403) {
    return 'Your session may have expired. Sign in again and retry.';
  }
  if (message.toLowerCase().includes('turbo settings')) {
    return 'Use a threshold from 1 to 100 cigarettes, a window from 1 to 1,440 minutes, and a cooldown from 1 to 10,080 minutes.';
  }
  if (
    code === 'PGRST202' &&
    `${message} ${hint}`.toLowerCase().includes('update_turbo_settings')
  ) {
    return 'Turbo settings are not enabled on this database yet. Apply the latest Supabase migrations, then retry.';
  }
  if (
    (code === '42703' || code === 'PGRST204') &&
    /turbo_(limit|window_minutes|cooldown_minutes)/i.test(`${message} ${hint}`)
  ) {
    return 'Turbo settings are missing from this database. Apply the latest Supabase migrations, then reload the app.';
  }
  if (status === 0 || /network|fetch/i.test(message)) {
    return 'Could not connect to Smoke Tracker. Check your connection and try again.';
  }
  return 'Could not save Turbo settings. Please retry.';
}

function isPositiveInteger(value: unknown, maximum: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= maximum
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
