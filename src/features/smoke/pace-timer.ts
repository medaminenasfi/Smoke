export type PaceInterval = 15 | 20;

export type PacePreference = {
  active: boolean;
  intervalMinutes: PaceInterval;
  startedAt: string | null;
};

export const DEFAULT_PACE_PREFERENCE: PacePreference = {
  active: false,
  intervalMinutes: 15,
  startedAt: null,
};

export function parsePacePreference(value: unknown): PacePreference {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_PACE_PREFERENCE;
  }
  const record = value as Record<string, unknown>;
  return {
    active: record.active === true,
    intervalMinutes: record.intervalMinutes === 20 ? 20 : 15,
    startedAt:
      typeof record.startedAt === 'string' &&
      Number.isFinite(Date.parse(record.startedAt))
        ? record.startedAt
        : null,
  };
}

export function getPaceTimerProgress(
  preference: PacePreference,
  lastSmokedAt: string | null,
  nowMs: number,
): { deadlineMs: number | null; elapsedRatio: number; remainingMs: number } {
  const targetMs = preference.intervalMinutes * 60_000;
  if (!preference.active) {
    return { deadlineMs: null, elapsedRatio: 0, remainingMs: targetMs };
  }

  const smokeTime = lastSmokedAt ? Date.parse(lastSmokedAt) : Number.NaN;
  const activationTime = preference.startedAt
    ? Date.parse(preference.startedAt)
    : Number.NaN;
  const baseline = Math.max(
    Number.isFinite(smokeTime) ? smokeTime : 0,
    Number.isFinite(activationTime) ? activationTime : 0,
  );
  return {
    deadlineMs: baseline + targetMs,
    elapsedRatio: Math.min(1, Math.max(0, (nowMs - baseline) / targetMs)),
    remainingMs: Math.max(0, baseline + targetMs - nowMs),
  };
}
