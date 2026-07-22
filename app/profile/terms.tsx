import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { router } from 'expo-router';

const TERMS_URL = 'https://blinkmoney.in/legal/terms-of-use';

export default function TermsScreen() {
  return (
    <ErrorBoundary flow="profile" screen="terms">
      <InAppWebView
        returnParamKeys={[]}
        returnScheme="blinkmoney"
        title="Terms of service"
        url={TERMS_URL}
        onComplete={() => router.back()}
        onContinueInBrowser={async () => {
          await openSystemBrowser(TERMS_URL);
        }}
        onDismiss={() => router.back()}
      />
    </ErrorBoundary>
  );
}
