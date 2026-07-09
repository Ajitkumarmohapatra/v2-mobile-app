import { AppButton } from '@/components/ui/button/button';
import { Toast } from '@/components/ui/feedback/toast';
import { IntentCard, type IntentFlow } from '@/components/ui/intent/intent-card';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { IntentHeading } from './_components/intent-heading';

const CTA_LABEL: Record<IntentFlow, string> = {
  save: 'Start Building Wealth',
  borrow: 'Get Loan Against Funds',
};

/** BM Design `Intent Screen - Save` — `4960:18547`. */
export default function SignupIntentScreen() {
  const [intent, setIntent] = useState<IntentFlow>('save');
  const ctaLabel = useMemo(() => CTA_LABEL[intent], [intent]);

  return (
    <AppPage
      contentClassName="gap-space-24"
      pinFooter={false}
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
            onPress={() => router.replace('/signup/verify/email' as Href)}
          >
            {ctaLabel}
          </AppButton>
        </>
      }
      header={<BmNavHeader onHelpPress={() => {}} />}
    >
      <IntentHeading />

      <View className="w-full gap-space-16">
        <IntentCard
          badges={['SEBI compliant', 'Zero Lock-IN']}
          description="Daily savings in Stocks + FD + Gold, from ₹21/day"
          detailLine="Daily ************** ay"
          flow="save"
          selected={intent === 'save'}
          showPopularTag
          title="I want to start building wealth"
          onPress={() => setIntent('save')}
        />
        <IntentCard
          badges={['RBI Compliant', '9.99%  p.a*']}
          description="Quick cash without selling your mutual funds"
          detailLine="Daily ************** ay"
          flow="borrow"
          selected={intent === 'borrow'}
          title="I want Loan against my funds"
          onPress={() => setIntent('borrow')}
        />
      </View>
    </AppPage>
  );
}
