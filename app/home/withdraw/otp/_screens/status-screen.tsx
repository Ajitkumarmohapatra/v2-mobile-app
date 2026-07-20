import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';
import { useState } from 'react';

import { FundsRemainingCard } from '@/components/app/home/withdraw/funds-remaining-card';
import { WithdrawDetailsCard } from '@/components/app/home/withdraw/withdraw-details-card';
import {
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_TRACK_DETAILS,
} from '@/lib/mock/withdraw-data';

/** Track withdrawal status view (`4960:26806`). */
export function WithdrawStatusScreen() {
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <FundsRemainingCard amount={WITHDRAW_TRACK_DETAILS.fundsRemaining} />
        <WithdrawDetailsCard />

        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            onPress={() => router.replace(href(AppRoute.Home))}
          >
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
