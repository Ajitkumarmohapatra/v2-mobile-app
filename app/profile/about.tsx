import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { router } from 'expo-router';

const ABOUT_URL = 'https://blinkmoney.in/about';

export default function AboutScreen() {
  return (
    <ErrorBoundary flow="profile" screen="about">
      <InAppWebView
        returnParamKeys={[]}
        returnScheme="blinkmoney"
        title="About us"
        url={ABOUT_URL}
        onComplete={() => router.back()}
        onContinueInBrowser={async () => {
          await openSystemBrowser(ABOUT_URL);
        }}
        onDismiss={() => router.back()}
      />
    </ErrorBoundary>
  );
}
