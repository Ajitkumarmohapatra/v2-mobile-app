import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { PromoBannerCarousel } from '@/components/app/wealth/sip/invest/create/promo-banner-carousel';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  SIP_FREQUENCY_OPTIONS,
  useCreateSip,
} from '@/hooks/wealth/sip/invest/create';
import { fundDetailsRoute } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import { ComparisonChart } from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { CreateSipLoadingScreen } from './_screens/loading-screen';

const GOALS: GoalOption[] = [
  { id: 'freedom', label: 'Freedom', icon: '🎯' },
  { id: 'startup', label: 'Startup', icon: '🚀' },
  { id: 'gadgets', label: 'Gadgets', icon: '📱' },
  { id: 'emergencies', label: 'Emergencies', icon: '🚨' },
  { id: 'car', label: 'Car', icon: '🚗' },
  { id: 'vacation', label: 'Vacation', icon: '✈️' },
];

/**
 * App screen — amount + active-fund selection (`5170:23538`).
 *
 * `useCreateSip` seeds its amount/fund from the persisted draft, so it must not
 * mount until that draft has hydrated — otherwise a cold start reads `null` and
 * silently resets the user's saved amount to the fund minimum.
 */
export default function CreateSipScreen() {
  const draftHydrated = useInvestmentOrderFlowStore((s) => s._hasHydrated);
  if (!draftHydrated) return <CreateSipLoadingScreen />;
  return <CreateSipScreenBody />;
}

function CreateSipScreenBody() {
  const colors = useThemeColors();
  const [helpVisible, setHelpVisible] = useState(false);
  const sip = useCreateSip();

  if (sip.loading) return <CreateSipLoadingScreen />;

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
            options={SIP_FREQUENCY_OPTIONS}
            value={sip.frequency}
            onValueChange={sip.setFrequency}
          />
          <EnterAmountCard
            amount={sip.amount}
            expanded={sip.amountExpanded}
            onAmountChange={sip.setAmount}
            onExpandedChange={sip.setAmountExpanded}
          />
          {sip.amountError ? (
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-semantic-error',
              })}
            >
              {sip.amountError}
            </Text>
          ) : null}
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
            selectedId={sip.goal}
            showAddGoal={false}
            onSelect={sip.setGoal}
          />
        </View>

        <View className="gap-space-8">
          <View className="flex-row items-center justify-between">
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
            >
              Choose a fund
            </Text>
            {sip.refreshing ? (
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Refreshing…
              </Text>
            ) : null}
          </View>

          {sip.fetchError || sip.empty ? (
            <FeedbackState
              actionLabel={sip.fetchError ? 'Retry' : 'Refresh'}
              description={
                sip.fetchError
                  ? 'Check your connection and try again.'
                  : 'No funds are available right now.'
              }
              loading={sip.refreshing}
              title={sip.fetchError ? "Couldn't load funds" : 'No funds yet'}
              onAction={sip.refetch}
            />
          ) : (
            <View accessibilityRole="radiogroup" className="gap-space-8">
              {sip.fundOptions.map(({ fund, minimum, supported }) => (
                <FundOptionCard
                  key={fund.fundId}
                  minimum={minimum}
                  planType={fund.planType}
                  selected={sip.selectedFundId === fund.fundId}
                  subtitle={fund.fundName}
                  supported={supported}
                  title={fund.schemeName}
                  onDetails={() => router.push(fundDetailsRoute(fund.isin))}
                  onSelect={() => sip.selectFund(fund.fundId)}
                />
              ))}
            </View>
          )}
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
              status={
                sip.submitting
                  ? 'loading'
                  : sip.canSubmit
                    ? 'default'
                    : 'disabled'
              }
              widthStyle="fill"
              onPress={sip.submit}
            >
              {sip.ctaLabel}
            </Button>
            {sip.submitError ? (
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-semantic-error',
                })}
              >
                {sip.submitError}
              </Text>
            ) : null}
            <View className="flex-row items-center justify-center gap-space-4">
              <Ionicons
                color={colors.brand.secondary}
                name="shield-checkmark"
                size={16}
              />
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Order details are saved securely before verification.
              </Text>
            </View>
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
