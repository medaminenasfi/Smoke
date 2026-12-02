export type ProtectedDestination =
  | '/(tabs)'
  | '/(tabs)/packs'
  | '/(tabs)/stats'
  | '/(tabs)/settings'
  | '/brands'
  | '/admin/brands';

const protectedDestinations: Record<string, ProtectedDestination> = {
  '/': '/(tabs)',
  '/(tabs)': '/(tabs)',
  '/(tabs)/index': '/(tabs)',
  '/packs': '/(tabs)/packs',
  '/(tabs)/packs': '/(tabs)/packs',
  '/stats': '/(tabs)/stats',
  '/(tabs)/stats': '/(tabs)/stats',
  '/settings': '/(tabs)/settings',
  '/(tabs)/settings': '/(tabs)/settings',
  '/brands': '/brands',
  '/admin/brands': '/admin/brands',
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return 'Enter your email address.';
  }

  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return 'Enter a valid email address.';
  }

  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Use a password with at least 8 characters.';
  }

  return null;
}

export function validateLoginPassword(password: string): string | null {
  return password ? null : 'Enter your password.';
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | null {
  if (!confirmation) {
    return 'Confirm your password.';
  }

  return password === confirmation ? null : 'Passwords do not match.';
}

export function getSafeReturnDestination(
  destination: string | string[] | undefined,
): ProtectedDestination | null {
  if (typeof destination !== 'string') {
    return null;
  }

  return protectedDestinations[destination] ?? null;
}

export function getReturnDestinationFromSegments(
  segments: string[],
): ProtectedDestination | null {
  if (segments[0] === 'admin') {
    return getSafeReturnDestination(`/${segments.join('/')}`);
  }

  const lastSegment = segments[segments.length - 1];
  if (lastSegment === 'index' || lastSegment === '(tabs)') {
    return '/(tabs)';
  }

  return getSafeReturnDestination(`/${lastSegment}`);
}
