import type { Session, SupabaseClient } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { createSupabaseClient } from '@/lib/supabase';
import type { PublicAppConfig } from '@/types/config';
import type { Database } from '@/types/database.types';

import {
  exchangeAuthCode,
  getAuthErrorMessage,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  updatePassword,
  type AuthResult,
} from './auth-service';
import { getAuthRedirectUrl } from './auth-redirect';
import {
  getSessionConnectionMessage,
  isAuthConnectionFailure,
} from './session-connection';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';
type ProfileRoleStatus = 'idle' | 'loading' | 'ready' | 'error';
const SESSION_RESTORE_TIMEOUT_MS = 12_000;

class SessionRestoreTimeoutError extends Error {
  constructor() {
    super('Session restore timed out.');
    this.name = 'SessionRestoreTimeoutError';
  }
}

function getSessionRestoreErrorMessage(
  error: unknown,
  supabaseUrl: string,
): string {
  return error instanceof SessionRestoreTimeoutError ||
    isAuthConnectionFailure(error)
    ? getSessionConnectionMessage(supabaseUrl)
    : getAuthErrorMessage(error, 'restore your session');
}

function getSessionWithTimeout(
  client: SupabaseClient<Database>,
  supabaseUrl: string,
): ReturnType<typeof client.auth.getSession> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new SessionRestoreTimeoutError()),
      SESSION_RESTORE_TIMEOUT_MS,
    );

    void client.auth
      .getSession()
      .then(resolve, reject)
      .finally(() => clearTimeout(timeout));
  });
}

type AuthContextValue = {
  client: SupabaseClient<Database>;
  session: Session | null;
  status: AuthStatus;
  initializationError: string | null;
  isAdmin: boolean;
  profileRoleStatus: ProfileRoleStatus;
  profileRoleError: string | null;
  refreshProfileRole: () => Promise<void>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<AuthResult<{ needsEmailConfirmation: boolean }>>;
  signIn: (email: string, password: string) => Promise<AuthResult<null>>;
  requestReset: (email: string) => Promise<AuthResult<null>>;
  resendConfirmation: (email: string) => Promise<AuthResult<null>>;
  updatePassword: (password: string) => Promise<AuthResult<null>>;
  exchangeCode: (code: string) => Promise<AuthResult<null>>;
  signOut: () => Promise<AuthResult<null>>;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  config,
}: PropsWithChildren<{ config: PublicAppConfig }>) {
  const queryClient = useQueryClient();
  const [client] = useState(() => createSupabaseClient(config));
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );
  const [profileRole, setProfileRole] = useState<{
    userId: string;
    isAdmin: boolean;
    error: string | null;
  } | null>(null);
  const currentUserId = useRef<string | null>(null);
  const profileRoleRequest = useRef(0);
  const currentProfileRole =
    session && profileRole?.userId === session.user.id ? profileRole : null;
  const isAdmin = currentProfileRole?.isAdmin ?? false;
  const profileRoleStatus: ProfileRoleStatus = !session
    ? 'idle'
    : currentProfileRole
      ? currentProfileRole.error
        ? 'error'
        : 'ready'
      : 'loading';
  const profileRoleError = currentProfileRole?.error ?? null;

  const applySession = useCallback(
    (nextSession: Session | null) => {
      const nextUserId = nextSession?.user.id ?? null;

      if (currentUserId.current !== nextUserId) {
        queryClient.clear();
        currentUserId.current = nextUserId;
      }

      setSession(nextSession);
      setStatus(nextSession ? 'authenticated' : 'unauthenticated');
      setInitializationError(null);
    },
    [queryClient],
  );

  const refreshSession = useCallback(async () => {
    setStatus('loading');

    try {
      const { data, error } = await getSessionWithTimeout(
        client,
        config.supabaseUrl,
      );
      if (error) {
        setStatus('error');
        setInitializationError(
          getSessionRestoreErrorMessage(error, config.supabaseUrl),
        );
        return;
      }

      applySession(data.session);
    } catch (error) {
      setStatus('error');
      setInitializationError(
        getSessionRestoreErrorMessage(error, config.supabaseUrl),
      );
    }
  }, [applySession, client, config.supabaseUrl]);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      applySession(nextSession);
    });

    void getSessionWithTimeout(client, config.supabaseUrl)
      .then(({ data, error }) => {
        if (!isMounted || authEventReceived) {
          return;
        }

        if (error) {
          setStatus('error');
          setInitializationError(
            getSessionRestoreErrorMessage(error, config.supabaseUrl),
          );
          return;
        }

        applySession(data.session);
      })
      .catch((error: unknown) => {
        if (isMounted && !authEventReceived) {
          setStatus('error');
          setInitializationError(
            getSessionRestoreErrorMessage(error, config.supabaseUrl),
          );
        }
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [applySession, client, config.supabaseUrl]);

  const fetchProfileRole = useCallback(
    async (userId: string) => {
      try {
        const { data, error } = await client
          .from('profiles')
          .select('is_admin')
          .eq('id', userId)
          .maybeSingle();

        return {
          isAdmin: !error && data ? data.is_admin : false,
          error:
            error || !data
              ? 'Could not verify your account permissions. Check your connection and Supabase project, then retry.'
              : null,
        };
      } catch {
        return {
          isAdmin: false,
          error:
            'Could not verify your account permissions. Check your connection and Supabase project, then retry.',
        };
      }
    },
    [client],
  );

  const refreshProfileRole = useCallback(async () => {
    const userId = session?.user.id;
    if (!userId) {
      return;
    }

    const requestId = ++profileRoleRequest.current;
    setProfileRole(null);
    const result = await fetchProfileRole(userId);
    if (profileRoleRequest.current === requestId) {
      setProfileRole({ userId, ...result });
    }
  }, [fetchProfileRole, session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      return;
    }

    let isCurrent = true;
    const requestId = ++profileRoleRequest.current;
    const loadRole = async () => {
      const result = await fetchProfileRole(userId);
      if (isCurrent && profileRoleRequest.current === requestId) {
        setProfileRole({ userId, ...result });
      }
    };

    void loadRole();
    return () => {
      isCurrent = false;
      profileRoleRequest.current += 1;
    };
  }, [fetchProfileRole, session?.user.id]);

  const actions = useMemo<AuthContextValue>(
    () => ({
      client,
      session,
      status,
      initializationError,
      isAdmin,
      profileRoleStatus,
      profileRoleError,
      refreshProfileRole,
      signUp: (email, password) =>
        signUpWithEmail(
          client.auth,
          email,
          password,
          getAuthRedirectUrl('auth/callback'),
        ),
      signIn: (email, password) =>
        signInWithEmail(client.auth, email, password),
      requestReset: (email) =>
        requestPasswordReset(
          client.auth,
          email,
          getAuthRedirectUrl('auth/reset-password'),
        ),
      resendConfirmation: (email) =>
        resendSignupConfirmation(
          client.auth,
          email,
          getAuthRedirectUrl('auth/callback'),
        ),
      updatePassword: (password) => updatePassword(client.auth, password),
      exchangeCode: (code) => exchangeAuthCode(client.auth, code),
      signOut: async () => {
        const result = await signOut(client.auth);
        if (result.ok) {
          queryClient.clear();
          applySession(null);
        }
        return result;
      },
      refreshSession,
    }),
    [
      applySession,
      client,
      initializationError,
      isAdmin,
      profileRoleError,
      profileRoleStatus,
      queryClient,
      refreshProfileRole,
      refreshSession,
      session,
      status,
    ],
  );

  return (
    <AuthContext.Provider value={actions}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
}
