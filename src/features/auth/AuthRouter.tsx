import { Stack, router, useLocalSearchParams, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, ErrorState } from '@/components/common';
import { AuthSubmitButton } from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  getReturnDestinationFromSegments,
  getSafeReturnDestination,
} from '@/features/auth/auth-validation';
import { useAppColors } from '@/styles/useAppColors';

function isPublicAuthRoute(segments: string[]): boolean {
  if (segments[0] === '(auth)') {
    return true;
  }

  return (
    segments[0] === 'auth' &&
    (segments[1] === 'callback' || segments[1] === 'reset-password')
  );
}

export function AuthRouter() {
  const colors = useAppColors();
  const segments = useSegments();
  const routeSegments: string[] = [...segments];
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = getSafeReturnDestination(params.returnTo);
  const {
    initializationError,
    isAdmin,
    profileRoleError,
    profileRoleStatus,
    refreshSession,
    session,
    status,
  } = useAuth();
  const isPublicRoute = isPublicAuthRoute(routeSegments);
  const isAuthGroup = routeSegments[0] === '(auth)';
  const isAdminRoute = routeSegments[0] === 'admin';
  const safeDestination =
    returnTo ?? getReturnDestinationFromSegments(routeSegments);

  useEffect(() => {
    if (status === 'loading' || status === 'error') {
      return;
    }

    if (!session && !isPublicRoute) {
      router.replace(
        safeDestination
          ? {
              pathname: '/(auth)/login',
              params: { returnTo: safeDestination },
            }
          : '/(auth)/login',
      );
      return;
    }

    if (session && isAuthGroup) {
      router.replace(safeDestination ?? '/(tabs)');
      return;
    }

    if (session && isAdminRoute && profileRoleStatus === 'ready' && !isAdmin) {
      router.replace('/(tabs)');
    }
  }, [
    isAdmin,
    isAdminRoute,
    isAuthGroup,
    isPublicRoute,
    profileRoleStatus,
    safeDestination,
    session,
    status,
  ]);

  if (status === 'loading') {
    return (
      <SafeAreaView
        style={[styles.gate, { backgroundColor: colors.background }]}
      >
        <View style={styles.gateContent}>
          <ActivityIndicator color={colors.primary} size="large" />
          <AppText accessibilityRole="status" variant="heading">
            Connecting to Smoke Tracker…
          </AppText>
          <AppText style={{ color: colors.muted, textAlign: 'center' }}>
            Restoring your account session.
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView
        style={[styles.gate, { backgroundColor: colors.background }]}
      >
        <View style={styles.gateContent}>
          <ErrorState
            title="Could not connect"
            message={initializationError ?? 'Check your connection and retry.'}
          />
          <AuthSubmitButton
            disabled={false}
            label="Try again"
            onPress={() => void refreshSession()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (
    (session && isAuthGroup) ||
    (!session && !isPublicRoute) ||
    (isAdminRoute &&
      profileRoleStatus !== 'ready' &&
      profileRoleStatus !== 'error') ||
    (isAdminRoute && profileRoleStatus === 'ready' && !isAdmin)
  ) {
    return <AppText accessibilityRole="status">Opening your account…</AppText>;
  }

  if (isAdminRoute && profileRoleStatus === 'error') {
    return (
      <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
        {profileRoleError}
      </AppText>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="brands" />
      <Stack.Screen name="admin/brands" />
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="auth/reset-password" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  gate: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  gateContent: {
    alignSelf: 'center',
    gap: 20,
    maxWidth: 560,
    width: '100%',
  },
});
