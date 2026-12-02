import {
  exchangeAuthCode,
  getAuthErrorMessage,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  updatePassword,
  type AuthApi,
} from '@/features/auth/auth-service';

describe('authentication service', () => {
  it('normalizes signup email and requests email confirmation redirect', async () => {
    const signUp = jest.fn().mockResolvedValue({
      data: { session: null },
      error: null,
    });
    const auth = { signUp } as unknown as AuthApi;

    await expect(
      signUpWithEmail(
        auth,
        ' User@Example.com ',
        'password123',
        'smoketracker://auth/callback',
      ),
    ).resolves.toEqual({
      ok: true,
      value: { needsEmailConfirmation: true },
    });
    expect(signUp).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'password123',
      options: { emailRedirectTo: 'smoketracker://auth/callback' },
    });
  });

  it('does not disclose whether a duplicate signup email exists', async () => {
    const signUp = jest.fn().mockResolvedValue({
      data: { session: null },
      error: {
        code: 'user_already_exists',
        message: 'User already registered',
      },
    });

    const result = await signUpWithEmail(
      { signUp } as unknown as AuthApi,
      'user@example.com',
      'password123',
      'https://app.example/auth/callback',
    );

    expect(result).toEqual({
      ok: false,
      message:
        'We could not create an account with those details. Try signing in or resetting your password.',
    });
  });

  it('reports invalid login credentials without exposing backend details', async () => {
    const signInWithPassword = jest.fn().mockResolvedValue({
      error: {
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      },
    });

    const result = await signInWithEmail(
      { signInWithPassword } as unknown as AuthApi,
      'USER@example.com',
      'wrong-password',
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain('Email or password is incorrect');
      expect(result.message).not.toContain('invalid_credentials');
    }
  });

  it('uses a neutral success result for password reset requests', async () => {
    const resetPasswordForEmail = jest.fn().mockResolvedValue({ error: null });
    const auth = { resetPasswordForEmail } as unknown as AuthApi;

    await expect(
      requestPasswordReset(
        auth,
        ' USER@example.com ',
        'https://app.example/auth/reset-password',
      ),
    ).resolves.toEqual({ ok: true, value: null });
    expect(resetPasswordForEmail).toHaveBeenCalledWith('user@example.com', {
      redirectTo: 'https://app.example/auth/reset-password',
    });
  });

  it('resends signup confirmation to the configured callback', async () => {
    const resend = jest.fn().mockResolvedValue({ error: null });
    const auth = { resend } as unknown as AuthApi;

    await expect(
      resendSignupConfirmation(
        auth,
        ' USER@example.com ',
        'https://app.example/auth/callback',
      ),
    ).resolves.toEqual({ ok: true, value: null });
    expect(resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'user@example.com',
      options: { emailRedirectTo: 'https://app.example/auth/callback' },
    });
  });

  it('updates the password after a valid recovery session', async () => {
    const updateUser = jest.fn().mockResolvedValue({ error: null });

    await expect(
      updatePassword({ updateUser } as unknown as AuthApi, 'new-password-123'),
    ).resolves.toEqual({ ok: true, value: null });
    expect(updateUser).toHaveBeenCalledWith({ password: 'new-password-123' });
  });

  it('uses a safe error for invalid callback codes and maps network failures', async () => {
    const exchangeCodeForSession = jest
      .fn()
      .mockResolvedValue({ error: { message: 'invalid code' } });

    await expect(
      exchangeAuthCode(
        { exchangeCodeForSession } as unknown as AuthApi,
        'expired-code',
      ),
    ).resolves.toEqual({
      ok: false,
      message:
        'This link is invalid or has expired. Request a new one and try again.',
    });
    expect(
      getAuthErrorMessage(new Error('Failed to fetch'), 'sign in'),
    ).toContain('Check your connection');
  });

  it('surfaces sign-out failures instead of reporting success', async () => {
    const signOutMethod = jest
      .fn()
      .mockResolvedValue({ error: { message: 'storage unavailable' } });

    const result = await signOut({
      signOut: signOutMethod,
    } as unknown as AuthApi);

    expect(result).toEqual({
      ok: false,
      message: 'Could not sign out. Please try again.',
    });
  });
});
