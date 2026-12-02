import 'react-native-reanimated';

import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ConfigurationScreen } from '@/components/common';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { AuthRouter } from '@/features/auth/AuthRouter';
import { AppProviders } from '@/features/app/AppProviders';
import { readPublicAppConfig } from '@/lib/app-config';
import { useAppColorScheme } from '@/styles/useAppColors';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const colorScheme = useAppColorScheme();
  const config = readPublicAppConfig({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  });

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      {config.ok ? (
        <AppProviders>
          <AuthProvider config={config.value}>
            <AuthRouter />
          </AuthProvider>
        </AppProviders>
      ) : (
        <AppProviders>
          <ConfigurationScreen message={config.message} />
        </AppProviders>
      )}
    </ThemeProvider>
  );
}
