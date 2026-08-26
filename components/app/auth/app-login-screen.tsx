import { FeedbackState } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
import { useAppLogin, type UseAppLogin } from '@/hooks/auth/useAppLogin';
import { Link2Off, TriangleAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary text-center';

/**
 * How long the app gets to take focus before an escape hatch appears.
 *
 * Not a heuristic and nothing depends on it: Chrome resolves the `intent:` URL
 * on its own, so this only covers a browser that quietly ignored it. Long
 * enough that nobody whose app is opening ever sees the button flash.
 */
const HANDOFF_ESCAPE_DELAY_MS = 1_800;

/**
 * Waiting on the interstitial.
 *
 * Deliberately the same shape for both waits — the ring, a heading and one line
 * of copy — so a handoff that falls through to signing in here does not
 * re-flow the screen under the user. Only the words change.
 */
function AppLoginWaiting({
  leadingText,
  highlightedText,
  body,
}: {
  leadingText: string;
  highlightedText: string;
  body: string;
}) {
  return (
    <View className="flex-1 items-center justify-center">
      <View className="w-full items-center gap-2">
        <LoadingSpinner
          accessibilityLabel={`${leadingText} ${highlightedText}`}
        />
        <PageHeading
          className="text-center"
          highlightedText={highlightedText}
          leadingText={leadingText}
        />
        <Text className={bodyClass}>{body}</Text>
      </View>
    </View>
  );
}

function AppLoginHandoff({ onContinueHere }: { onContinueHere: () => void }) {
  const [escapeVisible, setEscapeVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setEscapeVisible(true),
      HANDOFF_ESCAPE_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  return (
    <Page className="bg-bg-page" scrollable={false}>
      <AppLoginWaiting
        body="We're handing you over to the BlinkMoney app."
        highlightedText="the app"
        leadingText="Opening"
      />
      <PageFooter>
        {escapeVisible ? (
          <Button variant="ghost" widthStyle="fill" onPress={onContinueHere}>
            Continue in this browser
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}

function AppLoginFailure({
  error,
  retrying,
  retry,
  hasExistingSession,
  continueToApp,
  useMobileLogin,
}: Pick<
  UseAppLogin,
  | 'retrying'
  | 'retry'
  | 'hasExistingSession'
  | 'continueToApp'
  | 'useMobileLogin'
> & { error: NonNullable<UseAppLogin['error']> }) {
  /**
   * At most two actions, and the primary is whatever actually moves this person
   * forward: retry the call that failed, carry on with the session already on
   * the device, or start a fresh login. Signing out is never the primary — a
   * link that expired says nothing about the account already signed in here.
   */
  const primary = error.retryable
    ? { label: 'Try again', onPress: retry }
    : hasExistingSession
      ? { label: 'Continue to app', onPress: continueToApp }
      : { label: 'Log in with mobile number', onPress: useMobileLogin };

  const showSecondary = error.retryable || hasExistingSession;

  return (
    <Page className="bg-bg-page" contentClassName="justify-center">
      <FeedbackState
        description={error.description}
        // A broken link when the link is what failed, a general fault when the
        // call did — the badge says which before the copy is read, and the two
        // have completely different actions under them.
        icon={error.retryable ? TriangleAlert : Link2Off}
        title={error.title}
        tone="error"
      />
      <PageFooter>
        <Button
          status={retrying ? 'loading' : 'default'}
          widthStyle="fill"
          onPress={primary.onPress}
        >
          {primary.label}
        </Button>
        {showSecondary ? (
          <Button variant="ghost" widthStyle="fill" onPress={useMobileLogin}>
            Log in with mobile number
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}

/**
 * Magic-link login (`/app-login`).
 *
 * Three states and no controls of its own while it is working: the link is
 * either being handed to the installed app, being exchanged for a session, or
 * being refused. On success the screen never renders a success state — it
 * replaces itself with `/`, which is what decides where the session belongs.
 */
export function AppLoginScreen() {
  const login = useAppLogin();

  if (login.phase === 'handoff') {
    return <AppLoginHandoff onContinueHere={login.continueHere} />;
  }

  if (login.phase === 'error' && login.error) {
    return (
      <AppLoginFailure
        continueToApp={login.continueToApp}
        error={login.error}
        hasExistingSession={login.hasExistingSession}
        retry={login.retry}
        retrying={login.retrying}
        useMobileLogin={login.useMobileLogin}
      />
    );
  }

  return (
    <Page className="bg-bg-page" scrollable={false}>
      <AppLoginWaiting
        body="This only takes a moment — please don't close this screen."
        highlightedText="you in"
        leadingText="Signing"
      />
    </Page>
  );
}
