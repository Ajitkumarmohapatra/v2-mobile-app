import {
  HelpDrawer,
  IconButton,
  IconButtonSpacer,
} from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { AppRoute, href } from '@/lib/routes';
import { useState } from 'react';

import { FundsRemainingCard } from '@/components/app/home/withdraw/funds-remaining-card';
import { WithdrawDetailsCard } from '@/components/app/home/withdraw/withdraw-details-card';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { formatRupees } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

/** Track withdrawal status view (`4960:26806`). */
export function WithdrawStatusScreen() {
  const [helpVisible, setHelpVisible] = useState(false);
  const amount = useWealthRedemptionFlowStore((state) => state.draft.amount);
  const reset = useWealthRedemptionFlowStore(
    (state) => state.resetRedemptionFlow,
  );
  // Terminal: the redemption is submitted and the step behind this one is a
  // consumed OTP. There is no back control, and hardware back leaves the same
  // way "Go to home" does rather than re-entering a spent flow.
  const { onBack } = useScreenBack(href(AppRoute.Home), {
    beforeLeave: reset,
  });
  const mockedRemaining = Math.max(0, 40_000 - (amount ?? 0));

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={<IconButtonSpacer />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <FundsRemainingCard amount={formatRupees(mockedRemaining)} />
        <WithdrawDetailsCard />

        <PageFooter>
          <Button size="lg" widthStyle="fill" onPress={onBack}>
            Go to home
          </Button>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
