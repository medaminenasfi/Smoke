import { AppScreen } from './AppScreen';
import { ErrorState } from './FeedbackStates';

export function ConfigurationScreen({ message }: { message: string }) {
  return (
    <AppScreen
      title="Configuration needed"
      description="Smoke Tracker needs its public Supabase settings before it can connect."
    >
      <ErrorState title="Missing or invalid settings" message={message} />
    </AppScreen>
  );
}
