export function parseMoneyAmount(value: string): number | null {
  const amountText = value.trim();
  if (!/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(amountText)) {
    return null;
  }

  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 99_999_999.99) {
    return null;
  }

  return amount;
}

export function getPackOperationMessage(
  error: unknown,
  action: 'load packs' | 'add wallet top-up' | 'buy pack' | 'switch pack',
): string {
  const details = getErrorDetails(error);
  const message = details.message?.toLowerCase() ?? '';

  if (
    details.code === 'P0001' &&
    message.includes('insufficient wallet balance')
  ) {
    return 'Your wallet balance is too low for this purchase.';
  }

  if (
    details.code === 'P0001' &&
    (message.includes('active brand not found') ||
      message.includes('active pack not found'))
  ) {
    return 'That brand or pack is no longer available. Refresh and try again.';
  }

  if (
    details.code === 'P0001' &&
    message.includes('request id was already used')
  ) {
    return 'This request could not be retried with changed details. Start a new request.';
  }

  if (
    details.code === '42501' ||
    details.status === 401 ||
    details.status === 403
  ) {
    return 'You do not have permission to perform this action.';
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
