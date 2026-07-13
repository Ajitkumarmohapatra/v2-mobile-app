import { AppButton } from '@/components/ui/button/button';
import { Toast } from '@/components/ui/feedback/toast';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import type { IntentFlow } from './_components/intent-card';

import { IntentHeading } from './_components/intent-heading';
import { IntentOptions } from './_components/intent-options';

const CTA_LABEL: Record<IntentFlow, string> = {
  save: 'Start Building Wealth',
  borrow: 'Loan Against Mutual Funds',
};

const CTA_ROUTE: Record<IntentFlow, Href> = {
  save: '/wealth/sip/invest/create',
  borrow: '/signup/verify/email',
};

/** App screen — composes library templates for signup intent (`4960:18547`). */
export default function IntentScreen() {
  const [intent, setIntent] = useState<IntentFlow>('save');
  const ctaLabel = useMemo(() => CTA_LABEL[intent], [intent]);

  return (
    <AppPage
      bodyAlign="start"
      className="bg-bg-card"
      contentClassName="gap-space-24"
      footerClassName="mx-auto w-full max-w-[358px]"
      footer={
        <>
          <Toast
            highlight="can do both"
            title="You "
            tone="inline"
            description=" on BlinkMoney. This just sets up your first experience."
          />
          <AppButton
            showTrailingArrow
            size="large"
            onPress={() => router.push(CTA_ROUTE[intent])}
          >
            {ctaLabel}
          </AppButton>
        </>
      }
      header={<BmNavHeader showDivider onHelpPress={() => {}} />}
    >
      <IntentHeading />
      <IntentOptions selected={intent} onSelect={setIntent} />
    </AppPage>
  );
}
