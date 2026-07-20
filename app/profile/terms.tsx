import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { router } from 'expo-router';

const TERMS_URL = 'https://blinkmoney.in/legal/terms-of-use';

export default function TermsScreen() {
  return (
    <ErrorBoundary flow="profile" screen="terms">
      <InAppWebView
        flow="profile"
        screen="terms"
        title="Terms of service"
        url={TERMS_URL}
        onCancel={() => router.back()}
        onComplete={() => router.back()}
      />
    </ErrorBoundary>
  );
}
