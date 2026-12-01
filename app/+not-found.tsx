import { AppButton, AppScreen, ErrorState } from '@/components/common';

export default function NotFoundScreen() {
  return (
    <AppScreen title="Page not found">
      <ErrorState
        title="This screen is unavailable"
        message="Return to the Home tab and choose one of the available sections."
      />
      <AppButton label="Go to Home" href="/" />
    </AppScreen>
  );
}
