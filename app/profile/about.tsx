import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBack } from '@/hooks/shared';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { AppRoute, href } from '@/lib/routes';

const ABOUT_URL = 'https://blinkmoney.in/about';

export default function AboutScreen() {
  return (
    <ErrorBoundary flow="profile" screen="about">
      <AboutWebView />
    </ErrorBoundary>
  );
}

function AboutWebView() {
  /** Profile is the only way in, so it is the only way out. */
  const { onBack: exit } = useScreenBack(href(AppRoute.Profile));

  return (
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
  );
}
