import { readPublicAppConfig } from '@/lib/app-config';
import appConfig from '../app.json';

describe('Expo notification client configuration', () => {
  it('includes Expo Notifications and a stable native app scheme', () => {
    expect(appConfig.expo.plugins).toContain('expo-notifications');
    expect(appConfig.expo.scheme).toBe('smoketracker');
  });
});

const validEnvironment = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://smoke-tracker.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'public-anon-key',
};

describe('readPublicAppConfig', () => {
  it('returns the configured public Supabase settings', () => {
    expect(readPublicAppConfig(validEnvironment)).toEqual({
      ok: true,
      value: {
        supabaseUrl: 'https://smoke-tracker.supabase.co',
        supabaseAnonKey: 'public-anon-key',
      },
    });
  });

  it('trims settings and normalizes a trailing URL slash', () => {
    expect(
      readPublicAppConfig({
        EXPO_PUBLIC_SUPABASE_URL: ' https://smoke-tracker.supabase.co/ ',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: ' public-anon-key ',
      }),
    ).toEqual({
      ok: true,
      value: {
        supabaseUrl: 'https://smoke-tracker.supabase.co',
        supabaseAnonKey: 'public-anon-key',
      },
    });
  });

  it('reports the required variables when settings are missing', () => {
    const result = readPublicAppConfig({});

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain('EXPO_PUBLIC_SUPABASE_URL');
      expect(result.message).toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
    }
  });

  it('rejects values containing only whitespace', () => {
    expect(
      readPublicAppConfig({
        EXPO_PUBLIC_SUPABASE_URL: '  ',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: '  ',
      }).ok,
    ).toBe(false);
  });

  it('rejects malformed or credential-bearing URLs', () => {
    expect(
      readPublicAppConfig({
        ...validEnvironment,
        EXPO_PUBLIC_SUPABASE_URL: 'not-a-url',
      }).ok,
    ).toBe(false);

    expect(
      readPublicAppConfig({
        ...validEnvironment,
        EXPO_PUBLIC_SUPABASE_URL: 'https://user:password@supabase.example',
      }).ok,
    ).toBe(false);

    expect(
      readPublicAppConfig({
        ...validEnvironment,
        EXPO_PUBLIC_SUPABASE_URL: 'ftp://supabase.example',
      }).ok,
    ).toBe(false);
  });
});
