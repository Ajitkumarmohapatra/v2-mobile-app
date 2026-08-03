import {
  HelpDrawer,
  IconButton,
  IconButtonSpacer,
} from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useHaptics } from '@/lib/haptics';
import { AppRoute, href } from '@/lib/routes';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useRedemptionInfoQuery } from '@/api/queries/wealth/useWealthQueries';
import { FundsRemainingCard } from '@/components/app/home/withdraw/funds-remaining-card';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { formatRupees } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

/** Track withdrawal status view (`4960:26806`). */
export function WithdrawStatusScreen() {
  const [helpVisible, setHelpVisible] = useState(false);
  const { success } = useHaptics();

  // The redemption is done by the time this screen exists, so entering it is
  // the completion. Fires once for the screen, not once per render.
  useEffect(() => {
    success();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const amount = useWealthRedemptionFlowStore((state) => state.draft.amount);
  const reset = useWealthRedemptionFlowStore(
    (state) => state.resetRedemptionFlow,
  );

  // Re-read what is left rather than subtracting from an assumed balance. The
  // previous figure was `40,000 - amount`, a portfolio total that belonged to
  // no user, printed on the screen that confirms real money moved.
  const remainingQuery = useRedemptionInfoQuery();
  const remaining = remainingQuery.data
    ? remainingQuery.data.reduce(
        (total, item) =>
          total + Math.max(0, Number(item.maxRedemptionAmount) || 0),
        0,
      )
    : null;
  // Terminal: the redemption is submitted and the step behind this one is a
  // consumed OTP. There is no back control, and hardware back leaves the same
  // way "Go to home" does rather than re-entering a spent flow.
  const { onBack } = useScreenBack(href(AppRoute.Home), {
    beforeLeave: reset,
  });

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

        {/* Only once the real figure has arrived; nothing stands in for it. */}
        {remaining != null ? (
          <FundsRemainingCard amount={formatRupees(remaining)} />
        ) : null}

        <View className="w-full gap-space-8">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Withdrawal requested
          </Text>
          <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
            {amount != null && amount > 0 ? (
              <View className="w-full flex-row items-center justify-between">
                <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
                  Amount
                </Text>
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                  {formatRupees(amount)}
                </Text>
              </View>
            ) : null}
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              Your fund house processes the redemption at the applicable NAV and
              credits your registered bank account. You can track it under
              transactions.
            </Text>
          </View>
        </View>

        <PageFooter>
          <Button haptic={false} size="lg" widthStyle="fill" onPress={onBack}>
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
