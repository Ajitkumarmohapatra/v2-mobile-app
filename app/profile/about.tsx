import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { AppRoute, href } from '@/lib/routes';

const ABOUT_URL = 'https://blinkmoney.in/about';

/** Profile is the only way in, so it is the only way out. */
const exit = () => returnToScreen(href(AppRoute.Profile));

export default function AboutScreen() {
  return (
    <ErrorBoundary flow="profile" screen="about">
      <InAppWebView
        returnParamKeys={[]}
        returnScheme="blinkmoney"
        title="About us"
        url={ABOUT_URL}
        onComplete={exit}
        onContinueInBrowser={async () => {
          await openSystemBrowser(ABOUT_URL);
        }}
        onDismiss={exit}
      />
    </ErrorBoundary>
  );
}
