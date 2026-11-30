import 'react-native-url-polyfill/auto';

export type PublicAppConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export type PublicAppConfigResult =
  { ok: true; value: PublicAppConfig } | { ok: false; message: string };

type PublicEnvironment = Readonly<Record<string, string | undefined>>;

export function readPublicAppConfig(
  environment: PublicEnvironment,
): PublicAppConfigResult {
  const supabaseUrl = environment.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = environment.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      message:
        'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your local .env file. See .env.example.',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    return {
      ok: false,
      message: 'EXPO_PUBLIC_SUPABASE_URL must be a valid absolute URL.',
    };
  }

  if (
    (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
    parsedUrl.username.length > 0 ||
    parsedUrl.password.length > 0
  ) {
    return {
      ok: false,
      message:
        'EXPO_PUBLIC_SUPABASE_URL must use HTTP or HTTPS and must not contain credentials.',
    };
  }

  return {
    ok: true,
    value: {
      supabaseUrl: parsedUrl.toString().replace(/\/$/, ''),
      supabaseAnonKey,
    },
  };
}
