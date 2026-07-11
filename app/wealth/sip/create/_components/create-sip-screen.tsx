import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { TopSelection } from '@/components/ui/selection/top-selection';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BasketCard } from './basket-card';
import { EnterAmountCard } from './enter-amount-card';

import { CreateSipHeading } from './create-sip-heading';

type SipFrequency = 'daily' | 'monthly' | 'onetime';

const FREQUENCY_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'monthly' as const, label: 'Monthly' },
  { value: 'onetime' as const, label: 'One time' },
];

/** App screen — composes library templates for SIP create (`5126:29916`). */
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
      <CreateSipHeading />

      <TopSelection
        options={FREQUENCY_OPTIONS}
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
