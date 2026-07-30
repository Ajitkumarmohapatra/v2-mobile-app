import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { AppRoute, href } from '@/lib/routes';

const TERMS_URL = 'https://blinkmoney.in/legal/terms-of-use';

/** Profile is the only way in, so it is the only way out. */
const exit = () => returnToScreen(href(AppRoute.Profile));

export default function TermsScreen() {
  return (
    <ErrorBoundary flow="profile" screen="terms">
      <InAppWebView
        returnParamKeys={[]}
        returnScheme="blinkmoney"
        title="Terms of service"
        url={TERMS_URL}
        onComplete={exit}
        onContinueInBrowser={async () => {
          await openSystemBrowser(TERMS_URL);
        }}
        onDismiss={exit}
      />
    </ErrorBoundary>
  );
}
