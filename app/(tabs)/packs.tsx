import { AppScreen, EmptyState } from '@/components/common';

export default function PacksScreen() {
  return (
    <AppScreen title="Packs" description="Manage personal packs and purchases.">
      <EmptyState
        title="Pack setup is coming next"
        message="Pack creation and purchase flows are planned for a later development phase."
      />
    </AppScreen>
  );
}
