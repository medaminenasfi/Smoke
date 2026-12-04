import {
  getSessionConnectionMessage,
  isAuthConnectionFailure,
} from '../src/features/auth/session-connection';

describe('session connection diagnostics', () => {
  it('explains that local Supabase must be running for a private LAN URL', () => {
    expect(getSessionConnectionMessage('http://192.168.1.24:54321')).toContain(
      'Start Docker Desktop',
    );
  });

  it('flags loopback URLs as local development endpoints', () => {
    expect(getSessionConnectionMessage('http://127.0.0.1:54321')).toContain(
      'use the computer’s current LAN IP',
    );
  });

  it('keeps hosted project failures distinct from local Docker failures', () => {
    expect(
      getSessionConnectionMessage('https://example.supabase.co'),
    ).toContain('Check your internet connection');
  });

  it('recognizes Supabase fetch timeouts and network errors', () => {
    expect(isAuthConnectionFailure(new Error('fetch failed: timed out'))).toBe(
      true,
    );
    expect(isAuthConnectionFailure({ message: 'Invalid credentials' })).toBe(
      false,
    );
  });
});
