import { AppScreen, EmptyState } from '@/components/common';

export default function StatsScreen() {
  return (
    <AppScreen
      title="Statistics"
      description="Review cigarette use and spending over time."
    >
      <EmptyState
        title="Statistics will appear here"
        message="Daily, weekly, monthly, and total summaries will be added after tracking data is available."
      />
    </AppScreen>
  );
}
