import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { router } from 'expo-router';

const ABOUT_URL = 'https://blinkmoney.in/about';

export default function AboutScreen() {
  return (
    <ErrorBoundary flow="profile" screen="about">
      <InAppWebView
        flow="profile"
        screen="about"
        title="About us"
        url={ABOUT_URL}
        onCancel={() => router.back()}
        onComplete={() => router.back()}
      />
    </ErrorBoundary>
  );
}
