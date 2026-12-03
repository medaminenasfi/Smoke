import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { AppButton, AppScreen, AppText } from '@/components/common';
import { AuthSubmitButton } from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function SettingsScreen() {
  const colors = useAppColors();
  const {
    isAdmin,
    profileRoleError,
    profileRoleStatus,
    refreshProfileRole,
    session,
    signOut,
  } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleAddBrand = () => {
    if (profileRoleStatus === 'ready' && isAdmin) {
      router.push('/admin/brands');
      return;
    }

    if (profileRoleStatus === 'loading') {
      Alert.alert(
        'Checking admin access',
        'Wait for the permission check to finish, then tap Add brand again.',
      );
      return;
    }

    Alert.alert(
      'Admin access required',
      profileRoleStatus === 'error'
        ? `${profileRoleError ?? 'Could not verify admin access.'} Check the Account ID above and confirm the app uses the same Supabase project where you promoted the account.`
        : `This account is not an admin. Account ID: ${session?.user.id ?? 'unavailable'}. Promote this account in the same Supabase project, then tap Refresh admin access.`,
    );
  };

  const handleSignOut = async () => {
    setError(null);
    setIsSigningOut(true);
    const result = await signOut();
    setIsSigningOut(false);

    if (!result.ok) {
      setError(result.message);
    }
  };

  return (
    <AppScreen
      title="Settings"
      description="Manage your account and preferences."
    >
      <View style={{ gap: spacing.md }}>
        <SettingsCard icon="person-circle-outline" title="Your account">
          <AppText accessibilityLabel="Signed-in email">
            {session?.user.email ?? 'Signed in'}
          </AppText>
          {session?.user.id ? (
            <AppText style={{ color: colors.muted }}>
              Account ID: {session.user.id}
            </AppText>
          ) : null}
        </SettingsCard>

        <SettingsCard
          icon={isAdmin ? 'shield-checkmark-outline' : 'shield-outline'}
          title="Admin access"
        >
          {profileRoleStatus === 'loading' ? (
            <AppText accessibilityRole="status" style={{ color: colors.muted }}>
              Checking this account’s permissions…
            </AppText>
          ) : null}
          {profileRoleStatus === 'error' ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {profileRoleError}
            </AppText>
          ) : null}
          {profileRoleStatus === 'ready' && isAdmin ? (
            <>
              <AppText style={{ color: colors.primary, fontWeight: '700' }}>
                Admin access is enabled for this account.
              </AppText>
            </>
          ) : null}
          {profileRoleStatus === 'ready' && !isAdmin ? (
            <AppText style={{ color: colors.muted }}>
              Admin access is off for this account. Compare the Account ID above
              with the profile you promoted in the same Supabase project.
            </AppText>
          ) : null}
          <AppButton
            label={
              profileRoleStatus === 'loading'
                ? 'Checking admin access…'
                : profileRoleStatus === 'error'
                  ? 'Admin access not verified'
                  : isAdmin
                    ? 'Add brand'
                    : 'Add brand (admin only)'
            }
            icon="add-circle-outline"
            onPress={handleAddBrand}
            disabled={profileRoleStatus === 'loading'}
          />
          {profileRoleStatus !== 'loading' ? (
            <AppButton
              label="Refresh admin access"
              icon="refresh-outline"
              onPress={() => void refreshProfileRole()}
            />
          ) : null}
        </SettingsCard>

        <SettingsCard icon="settings-outline" title="Tools">
          <AppButton
            label="Browse shared brands"
            icon="search-outline"
            href="/brands"
          />
          <AppButton
            label="Turbo Mode settings"
            icon="flash-outline"
            href="../turbo"
          />
          <AppButton label="Coffee Mode" icon="cafe-outline" href="../coffee" />
        </SettingsCard>
        {error ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </AppText>
        ) : null}
        <AuthSubmitButton
          disabled={isSigningOut}
          label={isSigningOut ? 'Signing out…' : 'Log out'}
          onPress={() => void handleSignOut()}
        />
      </View>
    </AppScreen>
  );
}

function SettingsCard({
  children,
  icon,
  title,
}: {
  children: React.ReactNode;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
}) {
  const colors = useAppColors();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.cardTitle}>
        <Ionicons name={icon} size={22} color={colors.primary} />
        <AppText variant="heading">{title}</AppText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  cardTitle: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
