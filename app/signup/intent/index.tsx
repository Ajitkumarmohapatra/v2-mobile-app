import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Toast } from '@/components/app/signup/intent/toast';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useIntentSelection } from '@/hooks/signup/intent';
import { AppRoute, helpCenterRoute, href } from '@/lib/routes';
import { INTENT_CTA_LABEL } from '@/lib/signup/intent';
import { useOnboardingStore } from '@/store/onboarding';
import { router } from 'expo-router';
import { CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';

export default function IntentScreen() {
  const hydrated = useOnboardingStore((s) => s._hasHydrated);
  // Signup has already been completed up to this point, so there is nowhere to
  // go back to — but back must not close the app either.
  useScreenBackHandler(null);

  if (!hydrated) {
    return <View accessibilityLabel="Loading" className="flex-1 bg-bg-card" />;
  }
  return (
    <ErrorBoundary flow="signup_intent" screen="intent">
      <IntentScreenBody />
    </ErrorBoundary>
  );
}

/** Mounted only after hydration, so the store reads below are the real values. */
function IntentScreenBody() {
  // Snapshot once: the user's own selection below must not trigger the skip.
  const [alreadySelected] = useState(
    () => useOnboardingStore.getState().productInterest,
  );

  const {
    intent,
    setIntent,
    error,
    hydrating,
    canContinue,
    loading,
    continue: onContinue,
    retry,
  } = useIntentSelection(alreadySelected);

  if (hydrating) {
    return <View accessibilityLabel="Loading" className="flex-1 bg-bg-card" />;
  }

  return (
    <Page contentClassName="gap-6 pb-6">
      <PageHeader
        leftContent={<BmHeaderLogo size="mark" />}
        rightContent={
          <IconButton
            icon={
              <NativeWindLucideIcon
                className="text-brand-secondary"
                icon={CircleHelp}
                size={20}
              />
            }
            variant="help"
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INTENT_HELP_OPENED);
              router.push(helpCenterRoute(href(AppRoute.SignupIntent)));
            }}
          />
        }
      />

      <IntentHeading />
      <IntentOptions selected={intent} onSelect={setIntent} />

      <PageFooter className="w-full gap-4">
        <>
          {error ? (
            <Toast title={error} tone="inline" variant="error" />
          ) : (
            <Toast
              highlight="can do both"
              title="You "
              tone="inline"
              variant="info"
              description=" on BlinkMoney. This just sets up your first experience."
            />
          )}
          <Button
            size="lg"
            status={
              loading
                ? 'loading'
                : error || canContinue
                  ? 'default'
                  : 'disabled'
            }
            widthStyle="fill"
            onPress={error ? retry : onContinue}
          >
            {error ? 'Try Again' : INTENT_CTA_LABEL[intent]}
          </Button>
        </>
      </PageFooter>
    </Page>
  );
}
