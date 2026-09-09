import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useAdditionalDetailsEvaluationQuery,
  useMandateStatusQuery,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import {
  getSipCapabilities,
  getSipLifecyclePhase,
} from '@/api/services/wealth/sip-status-policy';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { CancelPlanDrawer } from '@/components/app/home/fund/cancel-plan-drawer';
import { ReturnsComparisonCard } from '@/components/app/wealth/sip/details/returns-comparison-card';
import { SipOrderCard } from '@/components/app/wealth/sip/details/sip-order-card';
import { WhatsInsideCard } from '@/components/app/wealth/sip/details/whats-inside-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipFundDetails } from '@/hooks/home/useSipFundDetails';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { getErrorStatus } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  AppRoute,
  fundDetailsRoute,
  historyRoute,
  href,
  parseReturnToParam,
  sipCancellationRoute,
} from '@/lib/routes';
import { FD_BENCHMARK } from '@/lib/wealth/benchmarks';
import { toAllocationSlices } from '@/lib/wealth/fund-allocation';
import { fundDisplayName } from '@/lib/wealth/fund-display-name';
import { resolveFundAnnualReturn } from '@/lib/wealth/fund-returns';
import { classifyMandateLookup } from '@/lib/wealth/mandate-status';
import { formatNextPaymentDate } from '@/lib/wealth/next-payment-date';
import { getOrderDetailsCopy } from '@/lib/wealth/order-details-copy';
import {
  continueSip,
  sipOrderScopedRoute,
  startNewSip,
} from '@/lib/wealth/sip-navigation';
import {
  isSetupIncompleteSipStatus,
  isTerminalSipStatus,
} from '@/lib/wealth/sip-order-status';
import { getSipStageModel } from '@/lib/wealth/sip-stage';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronRight,
  List,
  MoveUpRight,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const FLOW = 'wealth_sip_details';

const GENERIC_RATE_NOTE =
  'This fund publishes no return figure, so a generic rate is shown.';

function money(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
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
        className="w-full flex-row items-center justify-between py-4"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
            <NativeWindLucideIcon
              className="text-brand-secondary"
              icon={Icon}
              size={16}
            />
          </View>
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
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

function InvestmentOrderDetails() {
  const { sipId, returnTo } = useLocalSearchParams<{
    sipId?: string;
    returnTo?: string;
  }>();
  const orderId = typeof sipId === 'string' ? sipId.trim() : '';
  const { state, order, refreshing, refetch } = useSipFundDetails(orderId);
  const isSip = order?.systematic !== false;
  const isLumpsum = !isSip;
  const copy = getOrderDetailsCopy(isSip);
  const [cancelOpen, setCancelOpen] = useState(false);
  const pendingExit = useRef<'cancel' | 'home' | null>(null);
  const runPendingExit = useCallback(() => {
    const exit = pendingExit.current;
    pendingExit.current = null;
    if (exit === 'cancel') {
      router.push(sipCancellationRoute(orderId));
      return;
    }
    if (exit === 'home') router.replace(href(AppRoute.Home));
  }, [orderId]);
  const { onBack } = useScreenBack(
    parseReturnToParam(returnTo) ?? href(AppRoute.Home),
  );

  const orderStatus = order?.status ?? null;
  const needsMandateLookup =
    isSip &&
    (orderStatus === 'bank_linked' || orderStatus === 'mandate_pending');
  const mandateStatusQuery = useMandateStatusQuery(orderId, {
    enabled: Boolean(orderId) && needsMandateLookup,
    retry: false,
  });
  const mandateLookup = classifyMandateLookup({
    enabled: Boolean(orderId) && needsMandateLookup,
    loading:
      mandateStatusQuery.isLoading ||
      (mandateStatusQuery.isFetching && !mandateStatusQuery.data),
    errorStatus: mandateStatusQuery.isError
      ? (getErrorStatus(mandateStatusQuery.error) ?? undefined)
      : undefined,
    status: mandateStatusQuery.data?.status,
  });
  const needsInvestmentReadiness =
    orderStatus === 'consent_pending' ||
    mandateLookup === 'approved' ||
    (isLumpsum && orderStatus === 'bank_linked');
  const additionalDetailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: needsInvestmentReadiness,
  });
  const kycQuery = useWealthKycEvaluationQuery({
    enabled: needsInvestmentReadiness,
  });
  const mandateResolutionError =
    mandateStatusQuery.isError &&
    getErrorStatus(mandateStatusQuery.error) !== 404;
  const setupResolutionError =
    mandateResolutionError ||
    additionalDetailsQuery.isError ||
    kycQuery.isError;
  const runRetrySetupResolution = useCallback(async () => {
    if (mandateResolutionError) {
      await mandateStatusQuery.refetch();
      return;
    }
    if (additionalDetailsQuery.isError) {
      await additionalDetailsQuery.refetch();
      return;
    }
    if (kycQuery.isError) await kycQuery.refetch();
  }, [
    additionalDetailsQuery,
    kycQuery,
    mandateResolutionError,
    mandateStatusQuery,
  ]);
  const retrySetupResolution = useSubmitGuard(runRetrySetupResolution);
  const setupResolutionFetching =
    mandateStatusQuery.isFetching ||
    additionalDetailsQuery.isFetching ||
    kycQuery.isFetching;

  const fundIsin = state.kind === 'ready' ? state.data.isin : null;
  const fundSheet = useFundInDepth(fundIsin);

  useEffect(() => {
    if (
      state.kind !== 'order-error' &&
      state.kind !== 'lookup-error' &&
      state.kind !== 'fund-unavailable'
    ) {
      return;
    }
    logApiError(new Error(`SIP details unresolved: ${state.kind}`), {
      api: 'wealth/investment-order/details',
      flow: FLOW,
      screen: 'details',
      action: 'load',
      detail: state.kind,
      safePayload: { has_order: Boolean(order) },
    });
  }, [state.kind, order]);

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

  const setupStage =
    order &&
    (isSetupIncompleteSipStatus(order.status) ||
      isTerminalSipStatus(order.status))
      ? getSipStageModel(order.status, {
          mandateLookup,
          mandateStatus: mandateStatusQuery.data?.status,
          additionalDetailsComplete:
            additionalDetailsQuery.data?.complete ?? null,
          kycNeeded: kycQuery.data?.kycNeeded ?? null,
          isSip,
        })
      : null;

  const continueSetup = useCallback((): void => {
    if (!setupStage?.route) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CONTINUE, {
      stage: setupStage.stage,
    });
    if (setupStage.route === AppRoute.SipCreate) {
      startNewSip();
      return;
    }
    continueSip(order?.investmentOrderId || orderId, setupStage.route);
  }, [order?.investmentOrderId, orderId, setupStage]);

  const resumeAction = setupStage?.route
    ? { label: setupStage.ctaLabel ?? 'Continue setup', onPress: continueSetup }
    : undefined;

  if (state.kind === 'invalid') {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Go back"
          description={copy.invalidDescription}
          title={copy.invalidTitle}
          onAction={onBack}
        />
      </Page>
    );
  }

  if (state.kind === 'loading') {
    return (
      <Page className="bg-bg-page" contentClassName="gap-6">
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
          description={copy.orderUnreadableDescription}
          loading={refreshing}
          title={copy.orderUnreadableTitle}
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  if (state.kind === 'lookup-error' || state.kind === 'fund-unavailable') {
    const unmapped = state.kind === 'fund-unavailable' && !setupStage;
    return (
      <Page className="bg-bg-page" contentClassName="gap-6">
        <FeedbackState
          actionLabel="Retry"
          description={
            unmapped
              ? copy.fundUnmappedDescription
              : copy.fundUnreadableDescription(Boolean(resumeAction))
          }
          loading={refreshing}
          title={unmapped ? copy.fundUnmappedTitle : copy.fundUnreadableTitle}
          onAction={() => void retry()}
        />
        {resumeAction ? (
          <PageFooter>
            <Button size="lg" widthStyle="fill" onPress={resumeAction.onPress}>
              {resumeAction.label}
            </Button>
          </PageFooter>
        ) : null}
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
  const frequency =
    copy.cadenceChipLabel ?? (details.frequency?.trim() || 'daily');
  const nextPayment = isSip ? formatNextPaymentDate(details) : null;
  const annualReturn = resolveFundAnnualReturn(fundSheet.data);
  const assetClasses = toAllocationSlices(data.fund.allocation)
    .sort((a, b) => b.percent - a.percent)
    .map((slice) => slice.label);

  const capabilities = getSipCapabilities(details.status, isSip);
  const canEditAmount = capabilities.canEditAmount;
  const canCancelSip = capabilities.canCancelSip;
  const isLive = getSipLifecyclePhase(details.status) === 'live';

  const openFundDetails = (): void => {
    if (!data.isin) return;
    router.push(fundDetailsRoute(data.isin, { sipId: orderId }));
  };

  const increaseAmount = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_INCREASE_AMOUNT, {
      has_backend_order: Boolean(details.investmentOrderId),
      is_edit: canEditAmount,
    });

    if (!canEditAmount) {
      startNewSip();
      return;
    }

    const editingOrderId = details.investmentOrderId || orderId;
    let draftFrequency: 'daily' | 'monthly' | null = null;
    if (isSip) {
      draftFrequency =
        frequency.toLowerCase() === 'monthly' ? 'monthly' : 'daily';
    }
    useInvestmentOrderFlowStore.getState().replaceDraft({
      investmentOrderId: editingOrderId,
      fundId: details.fundId ?? data.fund.fundId ?? null,
      isin: data.isin,
      amount,
      frequency: draftFrequency,
      startDate: isSip ? (details.startDate ?? '') : '',
      endDate: null,
      bankId: details.bankId ?? null,
      systematic: isSip,
    });
    router.push(sipOrderScopedRoute(AppRoute.SipCreate, editingOrderId));
  };

  return (
    <>
      <Page className="bg-bg-page" contentClassName="gap-6 py-2">
        <PageHeader
          faqPage={isSip ? FAQPage.SIP_DETAILS : FAQPage.ORDER_DETAILS}
          pageName={copy.pageTitle}
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />

        <SipOrderCard
          alias={fundDisplayName(data.fund, fundName)}
          amount={amount}
          assetClasses={assetClasses}
          checkingMandate={mandateStatusQuery.isLoading}
          currentValue={currentValue}
          frequency={frequency}
          fundName={fundName}
          gainAmount={gain}
          gainPercentage={gainPercentage}
          goal={details.goal}
          investedValue={investedValue}
          nextPayment={nextPayment}
          setupStage={setupStage}
          isSip={isSip}
          onContinueSetup={continueSetup}
          onOpenFund={data.isin ? openFundDetails : undefined}
        />
        {setupResolutionError ? (
          <View className="w-full gap-2  rounded-xl bg-semantic-error-bg p-4">
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {copy.setupResolutionError}
            </Text>
            <Button
              status={setupResolutionFetching ? 'loading' : 'default'}
              variant="secondary"
              onPress={() => void retrySetupResolution()}
            >
              Retry setup check
            </Button>
          </View>
        ) : null}
        <ReturnsComparisonCard
          disclosure={
            annualReturn.source === 'fund' ? undefined : GENERIC_RATE_NOTE
          }
          rows={[
            {
              key: 'fund',
              label: 'This fund',
              rate: annualReturn.rate,
              highlighted: true,
            },
            {
              key: FD_BENCHMARK.key,
              label: FD_BENCHMARK.label,
              rate: FD_BENCHMARK.rate,
            },
          ]}
        />

        <WhatsInsideCard allocation={data.fund.allocation} />

        {isLive ? (
          <View className="w-full gap-2">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              Quick actions
            </Text>
            <View className="w-full flex-row gap-2">
              {[
                {
                  label: canEditAmount
                    ? copy.editAmountAction
                    : copy.investAgainAction,
                  Icon: MoveUpRight,
                  onPress: increaseAmount,
                },
                ...(canCancelSip && copy.cancelPlanAction
                  ? [
                      {
                        label: copy.cancelPlanAction,
                        Icon: X,
                        onPress: () => {
                          logEvent(
                            ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CANCEL_OPENED,
                          );
                          haptics.warning();
                          setCancelOpen(true);
                        },
                      },
                    ]
                  : []),
              ].map((action) => (
                <Pressable
                  key={action.label}
                  accessibilityRole="button"
                  className="min-h-20 flex-1 justify-center rounded-xl border-[0.5px] border-border bg-bg-card p-4"
                  onPress={action.onPress}
                >
                  <View className="min-w-0 flex-row items-center gap-2">
                    <View className="size-9 shrink-0 items-center justify-center rounded-[6.5px] bg-bg-elevated">
                      <NativeWindLucideIcon
                        className="text-brand-icons"
                        icon={action.Icon}
                        size={16}
                      />
                    </View>
                    <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
                      {action.label}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {isLive ? (
          <View className="w-full rounded-xl  border-[0.5px] border-border-subtle bg-bg-card px-4">
            <ActionRow
              Icon={List}
              label="View all transactions"
              showDivider
              onPress={() => {
                logEvent(
                  ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_TRANSACTIONS_OPENED,
                );
                router.push(
                  historyRoute({
                    orderId: details.investmentOrderId || orderId,
                  }),
                );
              }}
            />
          </View>
        ) : null}
      </Page>

      <CancelPlanDrawer
        amount={money(amount)}
        frequency={frequency}
        goal={details.goal}
        nextDate={nextPayment}
        unitsValue={currentValue == null ? null : money(currentValue)}
        visible={cancelOpen}
        onClose={() => {
          pendingExit.current = null;
          setCancelOpen(false);
        }}
        onClosed={runPendingExit}
        onContinueCancel={() => {
          pendingExit.current = 'cancel';
          setCancelOpen(false);
        }}
        onGoHome={() => {
          pendingExit.current = 'home';
          setCancelOpen(false);
        }}
      />
    </>
  );
}

export default function InvestmentOrderDetailsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="details">
      <InvestmentOrderDetails />
    </ErrorBoundary>
  );
}
