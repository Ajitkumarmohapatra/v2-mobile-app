import { AppLoginScreen } from '@/components/app/auth/app-login-screen';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';

const FLOW = 'auth_magic_link';

/**
 * `…/app-login?userId=…&token=…&referralCode=…` — see {@link AppLoginScreen}.
 *
 * Reached three ways and never from inside the app: as a web page, as a
 * `blinkmoney://app-login` deep link, and as an App Link / Universal Link on a
 * device with the app installed.
 */
export default function AppLoginRoute() {
  return (
    <ErrorBoundary flow={FLOW} screen="app_login">
      <AppLoginScreen />
    </ErrorBoundary>
  );
}
