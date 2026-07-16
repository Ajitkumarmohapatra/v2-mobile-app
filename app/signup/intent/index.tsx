import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Toast } from '@/components/app/signup/intent/toast';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useIntentSelection } from '@/hooks/signup/intent';
import {
  getIntentNextRoute,
  INTENT_CTA_LABEL,
  productInterestToIntent,
} from '@/lib/signup/intent';
import { useOnboardingStore } from '@/store/onboarding';
import { Redirect } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';

/** Signup intent step (`4960:18547`) — first-time users only. */
export default function IntentScreen() {
  const hydrated = useOnboardingStore((s) => s._hasHydrated);
  const storedProductInterest = useOnboardingStore((s) => s.productInterest);
  // Snapshot at mount: if product interest was chosen on a prior visit, skip.
  const [alreadySelected] = useState(
    () => useOnboardingStore.getState().productInterest,
  );

  const {
    intent,
    setIntent,
    submitting,
    continue: onContinue,
  } = useIntentSelection(
    storedProductInterest
      ? productInterestToIntent(storedProductInterest)
      : 'save',
  );

  const ctaLabel = useMemo(() => INTENT_CTA_LABEL[intent], [intent]);

  if (hydrated && alreadySelected) {
    return <Redirect href={getIntentNextRoute(alreadySelected)} />;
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
