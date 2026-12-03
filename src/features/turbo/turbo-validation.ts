export type TurboSettings = {
  limit: number;
  windowMinutes: number;
  cooldownMinutes: number;
};

export type TurboSettingsDraft = {
  limit: string;
  windowMinutes: string;
  cooldownMinutes: string;
};

export type TurboSettingsErrors = Partial<
  Record<keyof TurboSettingsDraft, string>
>;

export type TurboSettingsResult =
  | { ok: true; value: TurboSettings }
  | { ok: false; errors: TurboSettingsErrors };

export const TURBO_LIMIT_RANGE = { min: 1, max: 100 } as const;
export const TURBO_WINDOW_RANGE = { min: 1, max: 1440 } as const;
export const TURBO_COOLDOWN_RANGE = { min: 1, max: 10080 } as const;

export function validateTurboSettings(
  draft: TurboSettingsDraft,
): TurboSettingsResult {
  const errors: TurboSettingsErrors = {};
  const limit = parseSetting(
    draft.limit,
    TURBO_LIMIT_RANGE,
    'Enter a whole-number cigarette threshold from 1 to 100.',
  );
  const windowMinutes = parseSetting(
    draft.windowMinutes,
    TURBO_WINDOW_RANGE,
    'Enter a whole-number window from 1 to 1,440 minutes.',
  );
  const cooldownMinutes = parseSetting(
    draft.cooldownMinutes,
    TURBO_COOLDOWN_RANGE,
    'Enter a whole-number cooldown from 1 to 10,080 minutes.',
  );

  if (limit.error) errors.limit = limit.error;
  if (windowMinutes.error) errors.windowMinutes = windowMinutes.error;
  if (cooldownMinutes.error) errors.cooldownMinutes = cooldownMinutes.error;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      limit: limit.value!,
      windowMinutes: windowMinutes.value!,
      cooldownMinutes: cooldownMinutes.value!,
    },
  };
}

function parseSetting(
  text: string,
  range: { min: number; max: number },
  error: string,
): { value: number; error?: never } | { value?: never; error: string } {
  const trimmed = text.trim();
  const value = Number(trimmed);
  if (
    !/^\d+$/.test(trimmed) ||
    !Number.isSafeInteger(value) ||
    value < range.min ||
    value > range.max
  ) {
    return { error };
  }
  return { value };
}
