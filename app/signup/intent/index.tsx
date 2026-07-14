import { ArrowRight } from 'lucide-react-native';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { Toast } from '@/components/app/signup/intent/toast';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import type { IntentFlow } from '@/components/app/signup/intent/intent-card';

import { IntentHeading } from '@/components/app/signup/intent/intent-heading';
import { IntentOptions } from '@/components/app/signup/intent/intent-options';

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
            size="lg" widthStyle="fill"
            onPress={() => router.push(CTA_ROUTE[intent])}
          >
            {ctaLabel}
          </Button>
        </>
        </PageFooter>
      </Page>
  );
}
