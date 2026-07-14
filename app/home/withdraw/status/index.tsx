import { ROUTES } from '@/lib/routes';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { HelpDrawer } from '@/components/app/_shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { WITHDRAW_FAQ_ITEMS, WITHDRAW_TRACK_DETAILS } from '../_shared/withdraw-data';
import { FundsRemainingCard } from '../_components/funds-remaining-card';
import { WithdrawDetailsCard } from '../_components/withdraw-details-card';

/** Track withdrawal status (`4960:26806`). */
export default function WithdrawStatusScreen() {
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={<IconButton variant="back" onPress={() => router.back()} />}
          rightContent={<IconButton variant="help" onPress={() => setHelpVisible(true)} />}
        />

        <FundsRemainingCard amount={WITHDRAW_TRACK_DETAILS.fundsRemaining} />
        <WithdrawDetailsCard />
      
        <PageFooter>
          <Button
            size="lg" widthStyle="fill"
            onPress={() => router.replace(ROUTES.home)}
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
