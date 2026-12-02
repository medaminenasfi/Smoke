import {
  getReturnDestinationFromSegments,
  getSafeReturnDestination,
  normalizeEmail,
  validateEmail,
  validateLoginPassword,
  validateNewPassword,
  validatePasswordConfirmation,
} from '@/features/auth/auth-validation';

describe('authentication validation', () => {
  it('normalizes email casing and surrounding whitespace', () => {
    expect(normalizeEmail('  User@Example.com ')).toBe('user@example.com');
    expect(validateEmail('  User@Example.com ')).toBeNull();
  });

  it('rejects malformed or oversized email addresses', () => {
    expect(validateEmail('not-an-email')).toBe('Enter a valid email address.');
    expect(validateEmail(`${'a'.repeat(250)}@example.com`)).toBe(
      'Enter a valid email address.',
    );
  });

  it('requires a new password of at least eight characters', () => {
    expect(validateNewPassword('1234567')).toContain('8 characters');
    expect(validateNewPassword('12345678')).toBeNull();
    expect(validateLoginPassword('x')).toBeNull();
    expect(validateLoginPassword('')).toBe('Enter your password.');
  });

  it('requires password confirmation to match', () => {
    expect(validatePasswordConfirmation('abcdefgh', '')).toBe(
      'Confirm your password.',
    );
    expect(validatePasswordConfirmation('abcdefgh', 'different')).toBe(
      'Passwords do not match.',
    );
    expect(validatePasswordConfirmation('abcdefgh', 'abcdefgh')).toBeNull();
  });

  it('only accepts known protected destinations for post-login redirects', () => {
    expect(getSafeReturnDestination('/packs')).toBe('/(tabs)/packs');
    expect(getSafeReturnDestination('/(tabs)/stats')).toBe('/(tabs)/stats');
    expect(getSafeReturnDestination('https://attacker.example')).toBeNull();
    expect(getSafeReturnDestination('//attacker.example')).toBeNull();
    expect(getSafeReturnDestination(['/(tabs)/settings'])).toBeNull();
    expect(getReturnDestinationFromSegments(['(tabs)', 'index'])).toBe(
      '/(tabs)',
    );
    expect(getSafeReturnDestination('/brands')).toBe('/brands');
    expect(getSafeReturnDestination('/admin/brands')).toBe('/admin/brands');
    expect(getReturnDestinationFromSegments(['admin', 'brands'])).toBe(
      '/admin/brands',
    );
  });
});
