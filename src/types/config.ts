export type PublicAppConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export type PublicAppConfigResult =
  { ok: true; value: PublicAppConfig } | { ok: false; message: string };
