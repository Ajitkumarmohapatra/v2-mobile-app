import { ROUTES } from '@/lib/routes';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { HelpDrawer } from '@/components/ui/sheet/drawer-sheet';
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
      <AppPage
        contentClassName="gap-space-24"
        footer={
          <AppButton
            size="large"
            onPress={() => router.replace(ROUTES.home)}
          >
            Go to home
          </AppButton>
        }
        header={
          <PageHeader
            showBack
            title="Withdraw funds"
            onBackPress={() => router.back()}
            onHelpPress={() => setHelpVisible(true)}
          />
        }
      >
        <FundsRemainingCard amount={WITHDRAW_TRACK_DETAILS.fundsRemaining} />
        <WithdrawDetailsCard />
      </AppPage>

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
