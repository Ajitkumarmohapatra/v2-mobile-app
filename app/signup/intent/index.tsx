import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Toast } from '@/components/app/signup/intent/toast';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useIntentSelection } from '@/hooks/signup/intent';
import { useOnboardingRoute } from '@/hooks/signup/useOnboardingRoute';
import { INTENT_CTA_LABEL, productInterestToIntent } from '@/lib/signup/intent';
import { useOnboardingStore } from '@/store/onboarding';
import { Redirect } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';

export default function IntentScreen() {
  const hydrated = useOnboardingStore((s) => s._hasHydrated);
  // One frame at most; a skeleton would only flash.
  if (!hydrated) return null;
  return <IntentScreenBody />;
}

/** Mounted only after hydration, so the store reads below are the real values. */
function IntentScreenBody() {
  // Snapshot once: the user's own selection below must not trigger the skip.
  const [alreadySelected] = useState(
    () => useOnboardingStore.getState().productInterest,
  );

  const { route: onboardingRoute } = useOnboardingRoute();

  const {
    intent,
    setIntent,
    submitting,
    continue: onContinue,
  } = useIntentSelection(
    alreadySelected ? productInterestToIntent(alreadySelected) : 'save',
  );

  const ctaLabel = useMemo(() => INTENT_CTA_LABEL[intent], [intent]);

  // Intent already chosen — resolve against the whole chain rather than always
  // sending them to the step straight after intent, which would bounce a user
  // who has since finished PAN or email back to a completed step.
  if (alreadySelected && onboardingRoute) {
    return <Redirect href={onboardingRoute} />;
  }

  return (
    <Page className="bg-bg-card" contentClassName="gap-space-24">
      <PageHeader
        leftContent={<BmHeaderLogo size="mark" />}
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />

      <IntentHeading />
      <IntentOptions selected={intent} onSelect={setIntent} />

      <PageFooter className="mx-auto w-full max-w-[358px]">
        <>
          <Toast
            highlight="can do both"
            title="You "
            tone="inline"
            description=" on BlinkMoney. This just sets up your first experience."
          />
          <Button
            icon={ArrowRight}
            size="lg"
            status={submitting ? 'loading' : 'default'}
            widthStyle="fill"
            onPress={onContinue}
          >
            {ctaLabel}
          </Button>
        </>
      </PageFooter>
    </Page>
  );
}
