export type BrandFormFields = {
  name: string;
  cigarettesPerPack: string;
  referencePrice: string;
};

export type BrandDraft = {
  name: string;
  cigarettes_per_pack: number;
  reference_price: number | null;
};

export type BrandFieldErrors = Partial<Record<keyof BrandFormFields, string>>;

export type BrandValidationResult =
  { ok: true; value: BrandDraft } | { ok: false; errors: BrandFieldErrors };

export function validateBrandForm(
  fields: BrandFormFields,
): BrandValidationResult {
  const errors: BrandFieldErrors = {};
  const name = fields.name.trim();
  const nameLength = Array.from(name).length;

  if (nameLength < 1 || nameLength > 80) {
    errors.name = 'Enter a brand name between 1 and 80 characters.';
  }

  const packSizeText = fields.cigarettesPerPack.trim();
  const packSize = Number(packSizeText);
  if (
    !/^\d+$/.test(packSizeText) ||
    !Number.isSafeInteger(packSize) ||
    packSize < 1 ||
    packSize > 2_147_483_647
  ) {
    errors.cigarettesPerPack = 'Enter a positive whole-number pack size.';
  }

  const priceText = fields.referencePrice.trim();
  let referencePrice: number | null = null;
  if (priceText) {
    const parsedPrice = Number(priceText);
    if (
      !/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(priceText) ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0 ||
      parsedPrice > 99_999_999.99
    ) {
      errors.referencePrice =
        'Enter an optional non-negative price with up to 2 decimal places.';
    } else {
      referencePrice = parsedPrice;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      cigarettes_per_pack: packSize,
      reference_price: referencePrice,
    },
  };
}

export function getBrandOperationMessage(
  error: unknown,
  action: 'load brands' | 'save brand' | 'archive brand' | 'log cigarette',
): string {
  const details = getErrorDetails(error);
  const message = details.message?.toLowerCase() ?? '';

  if (
    details.code === '23505' ||
    message.includes('duplicate key') ||
    message.includes('brands_name_key')
  ) {
    return 'A brand with this name already exists.';
  }

  if (
    details.code === '42501' ||
    details.status === 401 ||
    details.status === 403
  ) {
    return 'You do not have permission to perform this action.';
  }

  if (details.code === 'P0001' && message.includes('brand not found')) {
    return 'This brand is no longer available. Refresh the list and try again.';
  }

  if (details.code === 'PGRST116') {
    return 'This brand is no longer available. Refresh the list and try again.';
  }

  if (
    details.status === 0 ||
    message.includes('fetch') ||
    message.includes('network')
  ) {
    return 'Could not connect to Smoke Tracker. Check your connection and try again.';
  }

  return `Could not ${action}. Please try again.`;
}

function getErrorDetails(error: unknown): {
  code?: string;
  message?: string;
  status?: number;
} {
  if (error instanceof Error) {
    const details = error as Error & { code?: string; status?: number };
    return {
      code: details.code,
      message: details.message,
      status: details.status,
    };
  }

  if (typeof error === 'object' && error !== null) {
    const details = error as {
      code?: unknown;
      message?: unknown;
      status?: unknown;
    };
    return {
      code: typeof details.code === 'string' ? details.code : undefined,
      message:
        typeof details.message === 'string' ? details.message : undefined,
      status: typeof details.status === 'number' ? details.status : undefined,
    };
  }

  return {};
}
