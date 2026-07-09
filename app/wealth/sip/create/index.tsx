import { AppButton } from '@/components/ui/button/button';
import { BasketCard } from '@/components/ui/card/basket-card';
import { EnterAmountCard } from '@/components/ui/card/enter-amount-card';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { TopSelection } from '@/components/ui/selection/top-selection';
import { fontFamilies, mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

type SipFrequency = 'daily' | 'monthly' | 'onetime';

/** BM Design SIP Page — `5126:29916` / Enter amount section. */
export default function CreateSipScreen() {
  const [frequency, setFrequency] = useState<SipFrequency>('daily');
  const [amount, setAmount] = useState(151);
  const [amountExpanded, setAmountExpanded] = useState(false);

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <AppButton
          showTrailingArrow
          size="large"
          onPress={() => router.replace('/')}
        >
          Continue
        </AppButton>
      }
      header={
        <BmNavHeader
          showBack
          onBackPress={() => router.back()}
          onHelpPress={() => {}}
        />
      }
    >
      <Stepper currentStep={1} totalSteps={7} />

      <Text
        className="text-text-primary"
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        Start your{' '}
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          SIP
        </Text>
      </Text>

      <TopSelection
        options={[
          { value: 'daily', label: 'Daily' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'onetime', label: 'One time' },
        ]}
        value={frequency}
        onValueChange={setFrequency}
      />

      <EnterAmountCard
        amount={amount}
        expanded={amountExpanded}
        onAmountChange={setAmount}
        onExpandedChange={setAmountExpanded}
      />

      <View className="gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-heading',
          })}
        >
          Recommended basket
        </Text>
        <BasketCard
          allocations={[
            { label: 'Stocks · 65%' },
            { label: 'FD · 15%' },
            { label: 'Gold · 10%' },
          ]}
          disclaimer="Asset allocation is indicative & may include other asset classes too"
          returns="~14-15%"
          showPopularTag
          title="InstaGrowth"
          variant="sip"
          onExplorePress={() => {}}
        />
      </View>
    </AppPage>
  );
}
