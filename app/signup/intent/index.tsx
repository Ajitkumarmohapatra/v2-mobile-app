import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Toast } from '@/components/app/signup/intent/toast';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useIntentSelection } from '@/hooks/signup/intent';
import { INTENT_CTA_LABEL } from '@/lib/signup/intent';
import { useOnboardingStore } from '@/store/onboarding';
import { ArrowRight, CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';

export default function IntentScreen() {
  const hydrated = useOnboardingStore((s) => s._hasHydrated);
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
    <Page className="bg-bg-card" contentClassName="gap-space-24">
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
            onPress={() => {}}
          />
        }
      />

      <IntentHeading />
      <IntentOptions selected={intent} onSelect={setIntent} />

      <PageFooter className="mx-auto w-full max-w-[358px]">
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
            icon={ArrowRight}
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
