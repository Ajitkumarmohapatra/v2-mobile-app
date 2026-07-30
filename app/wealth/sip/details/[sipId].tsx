import { router, useLocalSearchParams } from 'expo-router';
import {
  Ban,
  Car,
  ChevronRight,
  CirclePlus,
  Coins,
  Gem,
  Landmark,
  List,
  PieChart,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  getSipCapabilities,
  getSipLifecyclePhase,
} from '@/api/services/wealth/sip-status-policy';
import FundChart from '@/assets/images/home/fund/chart.svg';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { CancelPlanDrawer } from '@/components/app/home/fund/cancel-plan-drawer';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useSipFundDetails } from '@/hooks/home/useSipFundDetails';
import { useSubmitGuard } from '@/hooks/shared';
import { logApiError } from '@/lib/observability';
import {
  AppRoute,
  fundDetailsRoute,
  href,
  sipCancellationRoute,
  wealthTransactionsRoute,
} from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  continueSip,
  sipInvestmentOrderRoute,
  startNewSip,
} from '@/lib/wealth/sip-navigation';
import { isSetupIncompleteSipStatus } from '@/lib/wealth/sip-order-status';
import { getSipStageModel, SIP_SETUP_STEPS } from '@/lib/wealth/sip-stage';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

const FLOW = 'wealth_sip_details';

/** Asset-class icons for the backend's free-form allocation `type`. */
const ALLOCATION_ICONS: Record<string, LucideIcon> = {
  equity: Landmark,
  stocks: Landmark,
  fd: Coins,
  debt: Coins,
  gold: Gem,
};

function allocationIcon(type: string): LucideIcon {
  return ALLOCATION_ICONS[type.trim().toLowerCase()] ?? PieChart;
}

function allocationLabel(type: string): string {
  const key = type.trim();
  if (!key) return 'Other';
  if (key.toLowerCase() === 'fd') return 'FD';
  return key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
}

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
      <Text className="font-helvetica-bold text-[8px] uppercase leading-[8px] text-text-secondary">
        {label}
      </Text>
      <Text className="font-helvetica-bold text-[14px] leading-[100%] text-text-primary">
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
          <Text className="font-helvetica-bold text-[14px] leading-[100%] text-text-primary">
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
  const { sipId } = useLocalSearchParams<{ sipId?: string }>();
  const orderId = typeof sipId === 'string' ? sipId.trim() : '';
  const { state, refreshing, refetch } = useSipFundDetails(orderId);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);

  // This order's own mandate, by its own ID. `mandate_pending` is the one status
  // that cannot say whether the bank has answered yet, so it is the only one
  // worth the extra call.
  const orderStatus = state.kind === 'ready' ? state.data.order.status : null;
  const mandateStatusQuery = useMandateStatusQuery(orderId, {
    enabled: Boolean(orderId) && orderStatus === 'mandate_pending',
  });

  useEffect(() => {
    if (state.kind !== 'order-error' && state.kind !== 'fund-unavailable') {
      return;
    }
    logApiError(new Error(`SIP details unresolved: ${state.kind}`), {
      api: 'wealth/investment-order/details',
      flow: FLOW,
      screen: 'details',
      action: 'load',
      safePayload: { state: state.kind },
    });
  }, [state.kind]);

  const runRetry = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_RETRY);
    try {
      await refetch();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order/details',
        flow: FLOW,
        screen: 'details',
        action: 'retry',
      });
    }
  }, [refetch]);
  const retry = useSubmitGuard(runRetry);

  if (state.kind === 'invalid') {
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

  // Nothing below renders until every dependency has resolved: a partially
  // loaded screen would have to invent the numbers it is missing.
  if (state.kind === 'loading') {
    return (
      <Page className="bg-bg-page" contentClassName="gap-space-16">
        <CardSkeleton height={4} />
        <CardSkeleton height={16} />
        <CardSkeleton height={10} />
      </Page>
    );
  }

  if (state.kind === 'order-error') {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Retry"
          description="Check your connection and try again."
          loading={refreshing}
          title="Could not load SIP details"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  // Reached only once the order, orders list and fund list have all settled and
  // the fund is genuinely absent from the configured list.
  if (state.kind === 'fund-unavailable') {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Retry"
          description="This fund is no longer offered or is not mapped to your SIP. Your investment is unaffected — contact support if this persists."
          loading={refreshing}
          title="Fund unavailable"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  const { data } = state;
  const details = data.order;
  const fundName = data.fundName;
  const amount = details.amount;
  const currentValue = data.currentValue;
  const investedValue = data.investedValue;
  const gain = data.gainAmount;
  const gainPercentage = data.gainPercentage;
  const frequency = details.frequency?.trim() || 'daily';
  const nextPayment = formatDate(details.nextInstallmentDate);

  /**
   * What this order is waiting on and where it resumes.
   *
   * `getSipStageModel` is the single status → next-action policy in the app; the
   * dashboard card reads the same function, so a card and this page can never
   * disagree about what the same order needs next. There is no backend
   * `nextAction`, so this is the authority — and it is fed the order's *own*
   * mandate status, never a user-level one.
   */
  const setupStage = isSetupIncompleteSipStatus(details.status)
    ? getSipStageModel(details.status, mandateStatusQuery.data?.status)
    : null;

  const continueSetup = (): void => {
    if (!setupStage?.route) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CONTINUE, {
      stage: setupStage.stage,
    });
    continueSip(details.investmentOrderId || orderId, setupStage.route);
  };

  // Editing this order's amount is only possible while it is still in setup.
  // Past that, a mandate has been taken against the current amount, so raising
  // it is a *new* SIP — not a rewrite of this one. Seeding this order's ID into
  // a fresh flow is what turned "start another SIP at ₹22" into "move the
  // approved order to ₹22".
  const canEditThisOrdersAmount = getSipCapabilities(
    details.status,
  ).canEditAmount;

  // Only a live SIP has anything to act on: an order still in setup has no
  // instalments to increase, no plan to cancel and no transactions to list.
  // Those surfaces are replaced by the setup card above and the fund overview.
  const isActive = getSipLifecyclePhase(details.status) === 'active';

  const openFundDetails = (): void => {
    if (!data.isin) return;
    // The order travels in the query string so the fund screen's back button
    // returns here even when it was opened without history.
    router.push(fundDetailsRoute(data.isin, { sipId: orderId }));
  };

  const increaseAmount = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_INCREASE_AMOUNT, {
      has_backend_order: Boolean(details.investmentOrderId),
      is_edit: canEditThisOrdersAmount,
    });

    if (!canEditThisOrdersAmount) {
      startNewSip();
      return;
    }

    const editingOrderId = details.investmentOrderId || orderId;
    useInvestmentOrderFlowStore.getState().replaceDraft({
      investmentOrderId: editingOrderId,
      fundId: details.fundId ?? data.fund.fundId ?? null,
      isin: data.isin,
      amount,
      frequency: frequency.toLowerCase() === 'monthly' ? 'monthly' : 'daily',
      startDate: details.startDate ?? '',
      endDate: null,
      bankId: details.bankId ?? null,
      systematic: true,
    });
    // The ID travels in the route, not only in the draft: the amount screen
    // refuses to edit an order it was not explicitly handed.
    router.push(sipInvestmentOrderRoute(AppRoute.SipCreate, editingOrderId));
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

      {/*
        A SIP still in setup shows what it is waiting on and the one way forward,
        above the fund figures — which for a pending order are all still empty.
      */}
      {setupStage ? (
        <View className="w-full gap-space-12 rounded-small-card border-[0.5px] border-brand-secondary bg-bg-card p-space-16">
          <View className="flex-row items-center justify-between">
            <Text className="font-helvetica-bold text-[10px] uppercase leading-[10px] text-text-secondary">
              Step {setupStage.step} of {SIP_SETUP_STEPS}
            </Text>
            {mandateStatusQuery.isLoading ? (
              <Text className="text-[10px] leading-[100%] text-text-secondary">
                Checking mandate…
              </Text>
            ) : null}
          </View>
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            {setupStage.label}
          </Text>
          <Text className="text-[12px] leading-[100%] text-text-secondary">
            {setupStage.subtext}
          </Text>
          {setupStage.ctaLabel && setupStage.route ? (
            <Button size="lg" widthStyle="fill" onPress={continueSetup}>
              {setupStage.ctaLabel}
            </Button>
          ) : null}
        </View>
      ) : null}

      <Pressable
        accessibilityHint="Opens this fund's details"
        accessibilityRole="button"
        className="w-full overflow-hidden rounded-small-card border-[0.5px] border-border bg-bg-card"
        disabled={!data.isin}
        onPress={openFundDetails}
      >
        <View className="w-full gap-space-16 pt-space-16">
          <View className="w-full flex-row items-start justify-between px-space-16">
            <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
              <FundLogo fundName={fundName} size={28} />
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
                  <Text className="text-[12px] leading-[100%] text-text-secondary">
                    Stocks
                  </Text>
                  <MetaDot />
                  <Text className="text-[12px] leading-[100%] text-text-secondary">
                    FD
                  </Text>
                  <MetaDot />
                  <Text className="text-[12px] leading-[100%] text-text-secondary">
                    Gold
                  </Text>
                </View>
              </View>
            </View>
            <View className="items-end gap-space-8">
              <View className="rounded-pill bg-brand-accent/10 px-space-8 py-1">
                <Text className="font-helvetica-bold text-[12px] leading-[100%] text-text-link">
                  {frequency.toUpperCase()}
                </Text>
              </View>
              <View className="flex-row items-center gap-1 rounded-pill border border-border-input bg-bg-input-field px-space-12 py-1">
                <NativeWindLucideIcon
                  className="text-text-primary"
                  icon={Car}
                  size={12}
                />
                <Text className="text-[12px] leading-[100%] text-text-primary">
                  Car
                </Text>
              </View>
            </View>
          </View>

          <View className="w-full gap-0.5 px-space-16">
            <Text className="text-[10px] leading-[100%] text-text-secondary">
              CURRENT VALUE
            </Text>
            {currentValue == null ? (
              // No holding yet — a SIP that has not been debited has no value.
              // An invented figure here would read as the user's real money.
              <Text className="font-helvetica-bold text-[20px] leading-[100%] text-text-secondary">
                Awaiting first instalment
              </Text>
            ) : (
              <View className="flex-row items-baseline gap-1">
                <Text className="font-helvetica-bold text-2xl leading-[100%] text-text-primary">
                  {money(currentValue)}
                </Text>
                {gain != null && gainPercentage != null ? (
                  <View className="flex-row items-center gap-1">
                    <Text
                      className={cn(
                        'font-helvetica-bold text-[12px] leading-[100%]',
                        gain >= 0
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gain >= 0 ? '+' : '-'}
                      {money(Math.abs(gain))}
                    </Text>
                    <NativeWindLucideIcon
                      className={
                        gain >= 0
                          ? 'text-semantic-success'
                          : 'text-semantic-error'
                      }
                      icon={gain >= 0 ? TrendingUp : TrendingDown}
                      size={12}
                    />
                    <Text
                      className={cn(
                        'text-[12px] leading-[100%]',
                        gain >= 0
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gainPercentage.toFixed(2)}%
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          <FundChart height={84} width="100%" />
          <View className="h-px w-full bg-border-subtle" />
          <View className="w-full flex-row items-center justify-between px-space-16">
            <StatColumn
              label="Invested value"
              value={investedValue == null ? '—' : money(investedValue)}
            />
            <StatColumn
              align="center"
              label={`${frequency} amount`}
              value={money(amount)}
            />
            <StatColumn align="end" label="Next payment" value={nextPayment} />
          </View>
        </View>
        <View className="mt-space-16 w-full items-center bg-brand-decorative px-space-24 py-space-8">
          <Text className="text-[12px] leading-[100%] text-text-primary">
            Auto-investing {money(amount)} every{' '}
            {frequency.toLowerCase() === 'daily' ? 'day' : 'month'}
          </Text>
        </View>
      </Pressable>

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
            <Text className="flex-1 text-[12px] leading-[100%] text-text-primary">
              This fund
            </Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[92%] rounded-pill bg-brand-accent" />
            </View>
            <Text className="w-9 font-helvetica-bold text-[12px] leading-[100%] text-text-link">
              39.1%
            </Text>
          </View>
          <View className="w-full flex-row items-center gap-space-16">
            <Text className="flex-1 text-[12px] leading-[100%] text-text-secondary">
              Fixed deposit
            </Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[16%] bg-buttons-disabled" />
            </View>
            <Text className="w-9 text-right text-[12px] leading-[100%] text-text-secondary">
              7%
            </Text>
          </View>
        </View>
        <Text className="text-[10px] leading-[100%] text-text-secondary">
          Returns shown are annualized & indicative. FD rate is for comparison
          only. Past returns doesn&apos;t guarantee future returns.
        </Text>
      </View>

      {/* Allocation comes from the fund record; omitted when unpublished
          rather than shown as an invented split. */}
      {data.allocation ? (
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
              {data.allocation.map((slice) => (
                <View
                  key={slice.type}
                  className="flex-1 items-center justify-center gap-space-8 rounded-small-card bg-bg-input-field p-space-8"
                >
                  <NativeWindLucideIcon
                    className="text-brand-secondary"
                    icon={allocationIcon(slice.type)}
                    size={24}
                  />
                  <Text className="text-center text-[14px] leading-[100%] text-text-primary">
                    {allocationLabel(slice.type)} · {slice.percentage}%
                  </Text>
                </View>
              ))}
            </View>
            <Text className="text-[12px] leading-[100%] text-text-secondary">
              Asset allocation is indicative & may include other asset classes
              too
            </Text>
          </View>
        </View>
      ) : null}

      {isActive ? (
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
                label: canEditThisOrdersAmount
                  ? 'Increase\namount'
                  : 'Invest\nmore',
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
                  <Text className="font-helvetica-bold text-[16px] leading-[100%] text-text-primary">
                    {action.label}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {isActive ? (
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
          {/* <ActionRow Icon={Download} label="Download investment certificate" /> */}
        </View>
      ) : null}

      <CancelPlanDrawer
        dailyAmount={money(amount)}
        nextDate={nextPayment}
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onContinueCancel={() => {
          setCancelOpen(false);
          router.push(
            sipCancellationRoute(orderId, {
              dailyAmount: money(amount),
              investedValue: investedValue == null ? '—' : money(investedValue),
              streakDays: '24',
            }),
          );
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
