export function getSmokeOperationMessage(
  error: unknown,
  action: 'load dashboard' | 'load smoke history' | 'record cigarette',
): string {
  const details = getErrorDetails(error);
  const message = details.message?.toLowerCase() ?? '';

  if (details.code === 'P0001' && message.includes('pack is finished')) {
    return 'That pack is empty. Choose another active pack or log from a brand.';
  }
  if (details.code === 'P0001' && message.includes('pack not found')) {
    return 'That pack is no longer available to your account. Refresh and choose another source.';
  }
  if (details.code === 'P0001' && message.includes('brand not found')) {
    return 'That brand is no longer available. Refresh the list and choose another source.';
  }
  if (
    details.code === 'P0001' &&
    message.includes('request id was already used')
  ) {
    return 'This retry does not match the original smoke action. Choose a source and try again.';
  }
  if (
    details.code === '42501' ||
    details.status === 401 ||
    details.status === 403
  ) {
    return 'Your session may have expired. Sign in again and retry.';
  }
  if (
    details.status === 0 ||
    message.includes('fetch') ||
    message.includes('network')
  ) {
    return 'Could not connect. Your cigarette was not confirmed; check your connection and retry.';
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
