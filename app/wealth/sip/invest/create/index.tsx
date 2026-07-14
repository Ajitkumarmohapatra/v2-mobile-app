import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { PromoBannerCarousel } from '@/components/app/wealth/sip/invest/create/promo-banner-carousel';
import { TagPopular } from '@/components/app/wealth/sip/invest/create/tag-popular';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';

import { BasketCard } from '@/components/app/wealth/sip/invest/create/basket-card';
import { ComparisonChart } from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';

type SipFrequency = 'daily' | 'monthly' | 'onetime';

const FREQUENCY_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'monthly' as const, label: 'Monthly' },
  { value: 'onetime' as const, label: 'One time' },
];

const FREQUENCY_CTA: Record<SipFrequency, (amount: string) => string> = {
  daily: (amount) => `Set-up ${amount} daily savings`,
  monthly: (amount) => `Set-up ${amount} monthly savings`,
  onetime: (amount) => `Invest ${amount}`,
};

const GOALS: GoalOption[] = [
  { id: 'freedom', label: 'Freedom', icon: '🎯' },
  { id: 'startup', label: 'Startup', icon: '🚀' },
  { id: 'gadgets', label: 'Gadgets', icon: '📱' },
  { id: 'emergencies', label: 'Emergencies', icon: '🚨' },
  { id: 'car', label: 'Car', icon: '🚗' },
  { id: 'vacation', label: 'Vacation', icon: '✈️' },
];

/** App screen — SIP setup (`5170:23538`). */
export default function CreateSipScreen() {
  const colors = useThemeColors();
  const [frequency, setFrequency] = useState<SipFrequency>('daily');
  const [amount, setAmount] = useState(151);
  const [amountExpanded, setAmountExpanded] = useState(false);
  const [goal, setGoal] = useState('freedom');
  const [helpVisible, setHelpVisible] = useState(false);

  const ctaLabel = useMemo(
    () => FREQUENCY_CTA[frequency](`₹${amount.toLocaleString('en-IN')}`),
    [frequency, amount],
  );

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <Stepper currentStep={1} totalSteps={7} />

        <PromoBannerCarousel />

        <View className="gap-space-8">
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
        </View>

        <View className="gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-heading',
            })}
          >
            Pick a goal
          </Text>
          <GoalsPicker
            goals={GOALS}
            selectedId={goal}
            showAddGoal={false}
            onSelect={setGoal}
          />
        </View>

        <View className="relative gap-space-8">
          <View className="flex-row items-center justify-between">
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
            >
              Saving in
            </Text>
            <Pressable
              accessibilityRole="link"
              className="flex-row items-center gap-1"
              onPress={() => {}}
            >
              <Text
                className={cn(
                  'underline',
                  textStyleClassName(mobileTextStyles.button, {
                    colorClass: 'text-brand-secondary',
                  }),
                )}
              >
                Explore more funds
              </Text>
              <Ionicons
                color={colors.brand.secondary}
                name="chevron-forward"
                size={8}
              />
            </Pressable>
          </View>

          <View
            className="absolute left-0 right-0 z-10 items-center"
            pointerEvents="none"
            style={{ top: 27 }}
          >
            <TagPopular variant="basket" />
          </View>

          <BasketCard
            returns="~15% p.a.*"
            subtitle="A SEBI Regulated Fund"
            title="InstaGrowth Fund Basket"
            variant="sip"
            onPress={() => router.push(ROUTES.investFundDetails)}
          />
        </View>

        <ComparisonChart />

        <PageFooter>
          <View className="w-full gap-space-8">
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-tertiary',
              })}
            >
              *T&amp;C apply
            </Text>
            <Button
              icon={ArrowRight}
              size="lg"
              widthStyle="fill"
              onPress={() => router.push(ROUTES.panDetails)}
            >
              {ctaLabel}
            </Button>
          </View>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
