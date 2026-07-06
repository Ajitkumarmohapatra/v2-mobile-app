import { AppButton } from '@/components/ui/AppButton';
import { BmNavHeader } from '@/components/ui/BmNavHeader';
import { IntentCard, type IntentFlow } from '@/components/ui/IntentCard';
import { IntentHeading } from '@/components/ui/IntentHeading';
import { Toast } from '@/components/ui/Toast';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const CTA_LABEL: Record<IntentFlow, string> = {
  save: 'Start Building Wealth',
  borrow: 'Get Loan Against Funds',
};

/** BM Design `Intent Screen - Save` — `4960:18547`. */
export default function IntentScreen() {
  const insets = useSafeAreaInsets();
  const [intent, setIntent] = useState<IntentFlow>('save');

  const ctaLabel = useMemo(() => CTA_LABEL[intent], [intent]);

  const handleContinue = () => {
    router.replace('/');
  };

  return (
    <View
      className="mx-auto w-full max-w-[390px] flex-1 bg-bg-page"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <BmNavHeader onHelpPress={() => {}} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-space-24 px-space-16 pb-space-16"
        showsVerticalScrollIndicator={false}
      >
        <IntentHeading />

        <View className="w-full gap-space-16">
          <IntentCard
            badges={['SEBI compliant', 'Zero Lock-IN']}
            description="Daily savings in Stocks + FD + Gold, from ₹21/day"
            detailLine="Daily **************  ay"
            flow="save"
            selected={intent === 'save'}
            title="I want to start building wealth"
            onPress={() => setIntent('save')}
          />
          <IntentCard
            badges={['RBI Compliant', '9.99%  p.a*']}
            description="Quick cash without selling your mutual funds"
            detailLine="Daily **************  ay"
            flow="borrow"
            selected={intent === 'borrow'}
            title="I want Loan against my funds"
            onPress={() => setIntent('borrow')}
          />
        </View>
      </ScrollView>

      <View className="gap-space-16 px-space-16 pb-space-32 pt-space-16">
        <Toast
          highlight="can do both"
          title="You "
          tone="inline"
          description=" on BlinkMoney. This just sets up your first experience."
        />
        <AppButton showTrailingArrow size="large" onPress={handleContinue}>
          {ctaLabel}
        </AppButton>
      </View>
    </View>
  );
}
