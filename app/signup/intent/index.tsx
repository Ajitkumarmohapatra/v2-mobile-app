import { BmHeaderLogo, Toast } from '@/components/app/signup/_shared';
import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useIntentSelection } from '@/hooks/signup/intent';
import { FAQPage } from '@/lib/faq';
import { INTENT_CTA_LABEL } from '@/lib/signup/intent';
import {
  selectOnboardingProductInterest,
  useOnboardingBootstrapStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useState } from 'react';
import { View } from 'react-native';

export default function IntentScreen() {
  const hydrated = useOnboardingBootstrapStore((s) => s._hasHydrated);
  const userHydrated = useUserStore((s) => s._hasHydrated);
  const ownerUserId = useUserStore((s) => s.user?.id);
  // Signup has already been completed up to this point, so there is nowhere to
  // go back to — but back must not close the app either.
  useScreenBackHandler(null);

  if (!hydrated || !userHydrated) {
    return <View accessibilityLabel="Loading" className="flex-1 bg-bg-card" />;
  }
  return (
    <ErrorBoundary flow="signup_intent" screen="intent">
      <IntentScreenBody ownerUserId={ownerUserId} />
    </ErrorBoundary>
  );
}

/** Mounted only after hydration, so the store reads below are the real values. */
function IntentScreenBody({ ownerUserId }: { ownerUserId?: string }) {
  // Snapshot once: the user's own selection below must not trigger the skip.
  const [alreadySelected] = useState(() =>
    selectOnboardingProductInterest(
      useOnboardingBootstrapStore.getState(),
      ownerUserId,
    ),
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
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.SIGNUP_INTENT}
        leftContent={<BmHeaderLogo size="mark" />}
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
