import { AppScreen, EmptyState } from '@/components/common';

export default function SettingsScreen() {
  return (
    <AppScreen title="Settings" description="Manage your app preferences.">
      <EmptyState
        title="Settings are not available yet"
        message="Account preferences and timer settings will be added in later development phases."
      />
    </AppScreen>
  );
}
