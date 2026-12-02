import { useState } from 'react';
import { View } from 'react-native';

import { AppButton, AppScreen, AppText } from '@/components/common';
import { AuthSubmitButton } from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function SettingsScreen() {
  const colors = useAppColors();
  const { isAdmin, profileRoleStatus, session, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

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
        <AppText variant="heading">Account</AppText>
        <AppText accessibilityLabel="Signed-in email">
          {session?.user.email ?? 'Signed in'}
        </AppText>
        <AppButton label="Browse shared brands" href="/brands" />
        <AppButton label="Coffee Mode" href="../coffee" />
        {isAdmin && profileRoleStatus === 'ready' ? (
          <AppButton label="Manage shared brands" href="/admin/brands" />
        ) : null}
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
