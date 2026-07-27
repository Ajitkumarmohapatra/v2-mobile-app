import { router, useLocalSearchParams } from 'expo-router';
import {
  Ban,
  Car,
  ChevronRight,
  CirclePlus,
  Coins,
  Download,
  Gem,
  Landmark,
  List,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import FundChart from '@/assets/images/home/fund/chart.svg';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { CancelPlanDrawer } from '@/components/app/home/fund/cancel-plan-drawer';
import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, wealthTransactionsRoute } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

const FLOW = 'wealth_sip_details';
const MOCK_CURRENT_VALUE = 800;
const MOCK_INVESTED_VALUE = 612;

function MetaDot() {
  return <View className="h-3 w-px bg-border" />;
}

function money(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '2 Jun 2026';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

function StatColumn({
  label,
  value,
  align = 'start',
}: {
  label: string;
  value: string;
  align?: 'start' | 'center' | 'end';
}) {
  return (
    <View
      className={`flex-1 ${
        align === 'center'
          ? 'items-center'
          : align === 'end'
            ? 'items-end'
            : 'items-start'
      }`}
    >
      <Text className="font-mulish-bold text-[8px] uppercase text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-[14px] text-text-primary">
        {value}
      </Text>
    </View>
  );
}

function ActionRow({
  Icon,
  label,
  onPress,
  showDivider,
}: {
  Icon: LucideIcon;
  label: string;
  onPress?: () => void;
  showDivider?: boolean;
}) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between py-space-16"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-space-16">
          <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
            <NativeWindLucideIcon
              className="text-brand-secondary"
              icon={Icon}
              size={16}
            />
          </View>
          <Text className="font-mulish-bold text-[14px] text-text-primary">
            {label}
          </Text>
        </View>
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={ChevronRight}
          size={18}
        />
      </Pressable>
      {showDivider ? <View className="h-px w-full bg-border-subtle" /> : null}
    </>
  );
}

function FundDetailFlow() {
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const orderId = typeof id === 'string' ? id.trim() : '';
  const query = useInvestmentOrderQuery(orderId, { enabled: Boolean(orderId) });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/investment-order/details',
      flow: FLOW,
      screen: 'details',
      action: 'load',
    });
  }, [query.error]);

  const runRetry = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_RETRY);
    try {
      await query.refetch({ throwOnError: true });
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order/details',
        flow: FLOW,
        screen: 'details',
        action: 'retry',
      });
    }
  }, [query]);
  const retry = useSubmitGuard(runRetry);

  if (!orderId) {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Go back"
          description="Open this SIP again from your dashboard."
          title="SIP details unavailable"
          onAction={() => router.back()}
        />
      </Page>
    );
  }

  if (query.isLoading && !query.data) {
    return (
      <Page className="bg-bg-page" contentClassName="gap-space-16">
        <CardSkeleton height={4} />
        <CardSkeleton height={16} />
        <CardSkeleton height={10} />
      </Page>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(query.error, {
            api: 'wealth/investment-order/details',
            fallback: 'Check your connection and try again.',
          })}
          loading={query.isRefetching}
          title="Could not load SIP details"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  const details = query.data;
  const routeName = typeof name === 'string' ? name : '';
  const fundName =
    details?.fundName?.trim() ||
    routeName.replace(' Fund Basket', '') ||
    'Your fund';
  const amount = details?.amount && details.amount > 0 ? details.amount : 200;
  const currentValue =
    details?.holdings.totalMarketValue && details.holdings.totalMarketValue > 0
      ? details.holdings.totalMarketValue
      : MOCK_CURRENT_VALUE;
  const investedValue =
    details?.holdings.totalInvestedValue &&
    details.holdings.totalInvestedValue > 0
      ? details.holdings.totalInvestedValue
      : MOCK_INVESTED_VALUE;
  const gain = currentValue - investedValue;
  const gainPercentage = investedValue > 0 ? (gain / investedValue) * 100 : 0;
  const frequency = details?.frequency?.trim() || 'daily';
  const nextPayment = formatDate(details?.nextInstallmentDate);

  const increaseAmount = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_INCREASE_AMOUNT, {
      has_backend_order: Boolean(details?.investmentOrderId),
    });
    useInvestmentOrderFlowStore.getState().replaceDraft({
      investmentOrderId: details?.investmentOrderId || orderId,
      fundId: details?.fundId ?? null,
      isin: details?.isin ?? null,
      amount,
      frequency: frequency.toLowerCase() === 'monthly' ? 'monthly' : 'daily',
      startDate: details?.startDate ?? '',
      endDate: null,
      bankId: details?.bankId ?? null,
      systematic: true,
    });
    router.push(href(AppRoute.SipInvestCreate));
  };

  return (
    <Page className="bg-bg-page" contentClassName="gap-space-24 py-space-8">
      <PageHeader
        pageName="SIP details"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
      />

      <View className="w-full overflow-hidden rounded-small-card border-[0.5px] border-border bg-bg-card">
        <View className="w-full gap-space-16 pt-space-16">
          <View className="w-full flex-row items-start justify-between px-space-16">
            <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
              <FundPartnerLogos size={28} />
              <View className="min-w-0 flex-1 gap-0.5">
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-primary',
                  })}
                  numberOfLines={1}
                >
                  {fundName}
                </Text>
                <View className="flex-row items-center gap-space-8">
                  <Text className="text-[12px] text-text-secondary">
                    Stocks
                  </Text>
                  <MetaDot />
                  <Text className="text-[12px] text-text-secondary">FD</Text>
                  <MetaDot />
                  <Text className="text-[12px] text-text-secondary">Gold</Text>
                </View>
              </View>
            </View>
            <View className="items-end gap-space-8">
              <View className="rounded-pill bg-brand-accent/10 px-space-8 py-1">
                <Text className="font-mulish-bold text-[12px] text-text-link">
                  {frequency.toUpperCase()}
                </Text>
              </View>
              <View className="flex-row items-center gap-1 rounded-pill border border-border-input bg-bg-input-field px-space-12 py-1">
                <NativeWindLucideIcon
                  className="text-text-primary"
                  icon={Car}
                  size={12}
                />
                <Text className="text-[12px] text-text-primary">Car</Text>
              </View>
            </View>
          </View>

          <View className="w-full gap-0.5 px-space-16">
            <Text className="text-[10px] text-text-secondary">
              CURRENT VALUE
            </Text>
            <View className="flex-row items-baseline gap-1">
              <Text className="font-mulish-bold text-[32px] text-text-primary">
                {money(currentValue)}
              </Text>
              <View className="flex-row items-center gap-1">
                <Text className="font-mulish-bold text-[12px] text-semantic-success">
                  +{money(Math.max(gain, 0))}
                </Text>
                <NativeWindLucideIcon
                  className="text-semantic-success"
                  icon={TrendingUp}
                  size={12}
                />
                <Text className="text-[12px] text-semantic-success">
                  {Math.max(gainPercentage, 0).toFixed(2)}%
                </Text>
              </View>
            </View>
          </View>

          <FundChart height={84} width="100%" />
          <View className="h-px w-full bg-border-subtle" />
          <View className="w-full flex-row items-center justify-between px-space-16">
            <StatColumn label="Invested value" value={money(investedValue)} />
            <StatColumn
              align="center"
              label={`${frequency} amount`}
              value={money(amount)}
            />
            <StatColumn align="end" label="Next payment" value={nextPayment} />
          </View>
        </View>
        <View className="mt-space-16 w-full items-center bg-brand-decorative px-space-24 py-space-8">
          <Text className="text-[12px] text-text-primary">
            Auto-investing {money(amount)} every{' '}
            {frequency.toLowerCase() === 'daily' ? 'day' : 'month'}
          </Text>
        </View>
      </View>

      <View className="w-full gap-space-16 rounded-small-card border-[0.5px] border-border-subtle bg-bg-card p-space-24">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          This fund vs an FD
        </Text>
        <View className="w-full gap-space-8">
          <View className="w-full flex-row items-center gap-space-16">
            <Text className="flex-1 text-[12px] text-text-primary">
              This fund
            </Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[92%] rounded-pill bg-brand-accent" />
            </View>
            <Text className="w-9 font-mulish-bold text-[12px] text-text-link">
              39.1%
            </Text>
          </View>
          <View className="w-full flex-row items-center gap-space-16">
            <Text className="flex-1 text-[12px] text-text-secondary">
              Fixed deposit
            </Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[16%] bg-buttons-disabled" />
            </View>
            <Text className="w-9 text-right text-[12px] text-text-secondary">
              7%
            </Text>
          </View>
        </View>
        <Text className="text-[10px] text-text-secondary">
          Returns shown are annualized & indicative. FD rate is for comparison
          only. Past returns doesn&apos;t guarantee future returns.
        </Text>
      </View>

      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          What&apos;s inside
        </Text>
        <View className="w-full gap-space-16 rounded-small-card border-[0.5px] border-border bg-bg-card p-space-16">
          <View className="w-full flex-row gap-space-8">
            {[
              { label: 'Stocks · 65%', Icon: Landmark },
              { label: 'FD · 15%', Icon: Coins },
              { label: 'Gold · 10%', Icon: Gem },
            ].map(({ label, Icon }) => (
              <View
                key={label}
                className="flex-1 items-center justify-center gap-space-8 rounded-small-card bg-bg-input-field p-space-8"
              >
                <NativeWindLucideIcon
                  className="text-brand-secondary"
                  icon={Icon}
                  size={24}
                />
                <Text className="text-center text-[14px] text-text-primary">
                  {label}
                </Text>
              </View>
            ))}
          </View>
          <Text className="text-[12px] text-text-secondary">
            Asset allocation is indicative & may include other asset classes too
          </Text>
        </View>
      </View>

      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Quick actions
        </Text>
        <View className="w-full flex-row gap-space-8">
          {[
            {
              label: 'Increase\namount',
              Icon: CirclePlus,
              onPress: increaseAmount,
            },
            {
              label: 'Cancel plan',
              Icon: Ban,
              onPress: () => {
                logEvent(
                  ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CANCEL_OPENED,
                );
                setCancelOpen(true);
              },
            },
          ].map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              className="h-20 flex-1 justify-center rounded-small-card border-[0.5px] border-border bg-bg-card p-space-16"
              onPress={action.onPress}
            >
              <View className="flex-row items-center gap-space-8">
                <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
                  <NativeWindLucideIcon
                    className="text-brand-secondary"
                    icon={action.Icon}
                    size={16}
                  />
                </View>
                <Text className="font-mulish-bold text-[16px] text-text-primary">
                  {action.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="w-full rounded-small-card border-[0.5px] border-border-subtle bg-bg-card px-space-16">
        <ActionRow
          Icon={List}
          label="View all transactions"
          showDivider
          onPress={() => {
            logEvent(
              ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_TRANSACTIONS_OPENED,
            );
            router.push(wealthTransactionsRoute({ fund: fundName, orderId }));
          }}
        />
        <ActionRow Icon={Download} label="Download investment certificate" />
      </View>

      <CancelPlanDrawer
        dailyAmount={money(amount)}
        nextDate={nextPayment}
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onContinueCancel={() => {
          setCancelOpen(false);
          router.push({
            pathname: AppRoute.HomeFundCancel,
            params: {
              id: orderId,
              dailyAmount: money(amount),
              investedValue: money(investedValue),
              streakDays: '24',
            },
          });
        }}
        onGoHome={() => {
          setCancelOpen(false);
          router.replace(href(AppRoute.Home));
        }}
      />

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{ flow: FLOW, screen: 'details' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </Page>
  );
}

export default function FundDetailScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="details">
      <FundDetailFlow />
    </ErrorBoundary>
  );
}
