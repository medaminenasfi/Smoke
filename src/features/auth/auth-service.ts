import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

export type AuthApi = Pick<
  SupabaseClient<Database>['auth'],
  | 'exchangeCodeForSession'
  | 'resend'
  | 'resetPasswordForEmail'
  | 'signInWithPassword'
  | 'signOut'
  | 'signUp'
  | 'updateUser'
>;

export type AuthResult<T> =
  { ok: true; value: T } | { ok: false; message: string };

export function getAuthErrorMessage(error: unknown, action: string): string {
  const details = getErrorDetails(error);
  const code = details.code?.toLowerCase();
  const message = details.message?.toLowerCase() ?? '';

  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials')
  ) {
    return 'Email or password is incorrect. If you have not confirmed your email, check your inbox first.';
  }

  if (
    code === 'email_not_confirmed' ||
    message.includes('email not confirmed')
  ) {
    return 'Confirm your email using the link we sent, then try signing in again.';
  }

  if (code === 'user_already_exists' || code === 'email_exists') {
    return 'We could not create an account with those details. Try signing in or resetting your password.';
  }

  if (code === 'weak_password' || message.includes('password should be')) {
    return 'Choose a stronger password with at least 8 characters.';
  }

  if (code === 'over_email_send_rate_limit') {
    return 'Too many email requests. Wait a little while, then try again.';
  }

  if (
    details.status === 0 ||
    message.includes('fetch') ||
    message.includes('network')
  ) {
    return 'Could not connect to the authentication service. Check your connection and try again.';
  }

  return `Could not ${action}. Please try again.`;
}

export async function signUpWithEmail(
  auth: AuthApi,
  email: string,
  password: string,
  redirectTo: string,
): Promise<AuthResult<{ needsEmailConfirmation: boolean }>> {
  try {
    const { data, error } = await auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { emailRedirectTo: redirectTo },
    });

    if (error) {
      return {
        ok: false,
        message: getAuthErrorMessage(error, 'create account'),
      };
    }

    return {
      ok: true,
      value: { needsEmailConfirmation: data.session === null },
    };
  } catch (error) {
    return { ok: false, message: getAuthErrorMessage(error, 'create account') };
  }
}

export async function signInWithEmail(
  auth: AuthApi,
  email: string,
  password: string,
): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    return error
      ? { ok: false, message: getAuthErrorMessage(error, 'sign in') }
      : { ok: true, value: null };
  } catch (error) {
    return { ok: false, message: getAuthErrorMessage(error, 'sign in') };
  }
}

export async function requestPasswordReset(
  auth: AuthApi,
  email: string,
  redirectTo: string,
): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo,
      },
    );

    return error
      ? {
          ok: false,
          message: getAuthErrorMessage(error, 'request a password reset'),
        }
      : { ok: true, value: null };
  } catch (error) {
    return {
      ok: false,
      message: getAuthErrorMessage(error, 'request a password reset'),
    };
  }
}

export async function resendSignupConfirmation(
  auth: AuthApi,
  email: string,
  redirectTo: string,
): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: redirectTo },
    });

    return error
      ? {
          ok: false,
          message: getAuthErrorMessage(error, 'resend the confirmation email'),
        }
      : { ok: true, value: null };
  } catch (error) {
    return {
      ok: false,
      message: getAuthErrorMessage(error, 'resend the confirmation email'),
    };
  }
}

export async function exchangeAuthCode(
  auth: AuthApi,
  code: string,
): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.exchangeCodeForSession(code);

    return error
      ? {
          ok: false,
          message:
            'This link is invalid or has expired. Request a new one and try again.',
        }
      : { ok: true, value: null };
  } catch (error) {
    return {
      ok: false,
      message: getAuthErrorMessage(error, 'verify this link'),
    };
  }
}

export async function updatePassword(
  auth: AuthApi,
  password: string,
): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.updateUser({ password });

    return error
      ? {
          ok: false,
          message: getAuthErrorMessage(error, 'update your password'),
        }
      : { ok: true, value: null };
  } catch (error) {
    return {
      ok: false,
      message: getAuthErrorMessage(error, 'update your password'),
    };
  }
}

export async function signOut(auth: AuthApi): Promise<AuthResult<null>> {
  try {
    const { error } = await auth.signOut();

    return error
      ? { ok: false, message: getAuthErrorMessage(error, 'sign out') }
      : { ok: true, value: null };
  } catch (error) {
    return { ok: false, message: getAuthErrorMessage(error, 'sign out') };
  }
}

function getErrorDetails(error: unknown): {
  code?: string;
  message?: string;
  status?: number;
} {
  if (error instanceof Error) {
    const authError = error as Error & { code?: string; status?: number };
    return {
      code: authError.code,
      message: authError.message,
      status: authError.status,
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
