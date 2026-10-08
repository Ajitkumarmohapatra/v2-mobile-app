import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useAdditionalDetailsEvaluationQuery,
  useDiscardInvestmentOrderMutation,
  useMandateStatusQuery,
  useUpsertInvestmentOrderMutation,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { toPendingPayment } from '@/api/services/wealth/dashboard-normalizers';
import {
  getSipCapabilities,
  getSipLifecyclePhase,
} from '@/api/services/wealth/sip-status-policy';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { CancelPlanDrawer } from '@/components/app/home/fund/cancel-plan-drawer';
import { GrowStrip } from '@/components/app/home/grow-strip';
import { TransitDrawer } from '@/components/app/home/transit-drawer';
import { CancelSetupDrawer } from '@/components/app/wealth/sip/details/cancel-setup-drawer';
import {
  EditGoalDrawer,
  type GoalDraft,
} from '@/components/app/wealth/sip/details/edit-goal-drawer';
import { GoalProgressCard } from '@/components/app/wealth/sip/details/goal-progress-card';
import { ReturnsComparisonCard } from '@/components/app/wealth/sip/details/returns-comparison-card';
import { SipOrderCard } from '@/components/app/wealth/sip/details/sip-order-card';
import { SipSummaryCard } from '@/components/app/wealth/sip/details/sip-summary-card';
import { WhatsInsideCard } from '@/components/app/wealth/sip/details/whats-inside-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipFundDetails } from '@/hooks/home/useSipFundDetails';
import {
  useNavigateOnce,
  useScreenBackHandler,
  useSubmitGuard,
} from '@/hooks/shared';
import { getErrorStatus } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import {
  AppRoute,
  fundDetailsRoute,
  historyRoute,
  homeRoute,
  href,
  parseReturnToParam,
  sipCancellationRoute,
} from '@/lib/routes';
import { cn } from '@/lib/utils';
import { FD_BENCHMARK } from '@/lib/wealth/benchmarks';
import { toAllocationSlices } from '@/lib/wealth/fund-allocation';
import { fundDisplayName } from '@/lib/wealth/fund-display-name';
import { resolveFundAnnualReturn } from '@/lib/wealth/fund-returns';
import {
  defaultGoalTargetDate,
  GOAL_TARGET_AMOUNT_DEFAULT,
} from '@/lib/wealth/goal-defaults';
import { pendingTransitCopy } from '@/lib/wealth/grow-dashboard-model';
import { classifyMandateLookup } from '@/lib/wealth/mandate-status';
import {
  formatNextPaymentDate,
  resolveNextPaymentDate,
  resolveWealthCalendarDate,
} from '@/lib/wealth/next-payment-date';
import { getOrderDetailsCopy } from '@/lib/wealth/order-details-copy';
import { monthlyFor } from '@/lib/wealth/projection';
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
import {
  useInvestmentOrderFlowStore,
  useWealthRedemptionFlowStore,
} from '@/store/wealth';
import { useWealthSipContextStore } from '@/store/wealth/wealth.sip-context.store';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronRight,
  List,
  MoveUpRight,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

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
  tone = 'default',
}: {
  Icon: LucideIcon;
  label: string;
  onPress?: () => void;
  showDivider?: boolean;
  tone?: 'default' | 'destructive';
}) {
  const destructive = tone === 'destructive';
  return (
    <>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between py-4"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          <View
            className={cn(
              'size-9 items-center justify-center rounded-[6.5px]',
              destructive ? 'bg-semantic-error-bg' : 'bg-bg-elevated',
            )}
          >
            <NativeWindLucideIcon
              className={
                destructive ? 'text-semantic-error' : 'text-brand-secondary'
              }
              icon={Icon}
              size={16}
            />
          </View>
          <Text
            className={cn(
              'font-mulish-bold text-mobile-body-text leading-[150%]',
              destructive ? 'text-semantic-error' : 'text-text-primary',
            )}
          >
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
  const { state, order, orders, refreshing, refetch } =
    useSipFundDetails(orderId);
  const isSip = order?.systematic !== false;
  const isLumpsum = !isSip;
  const copy = getOrderDetailsCopy(isSip);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [setupCancelError, setSetupCancelError] = useState<string | null>(null);
  const discardOrder = useDiscardInvestmentOrderMutation();
  const isDiscardingOrder = useRef(false);
  const [isSetupCancelOpen, setIsSetupCancelOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [transitOpen, setTransitOpen] = useState(false);
  const [goalSaveError, setGoalSaveError] = useState<string | null>(null);
  const upsertOrder = useUpsertInvestmentOrderMutation();
  const pendingExit = useRef<'cancel' | 'home' | null>(null);
  const { navigateOnce } = useNavigateOnce();
  const runPendingExit = useCallback(() => {
    const exit = pendingExit.current;
    pendingExit.current = null;
    if (exit === 'cancel') {
      router.push(sipCancellationRoute(orderId));
      return;
    }
    if (exit === 'home') router.replace(href(AppRoute.Home));
  }, [orderId]);
  const backRoute = parseReturnToParam(returnTo) ?? href(AppRoute.Home);
  const handleBackPress = useCallback(
    () => returnToScreen(backRoute),
    [backRoute],
  );
  const shouldUseNativeDashboardBack =
    Platform.OS === 'ios' && returnTo === String(homeRoute('invest'));
  useScreenBackHandler(
    shouldUseNativeDashboardBack ? undefined : handleBackPress,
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
    orderStatus === 'awaiting_kyc_approval' ||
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
      order_status: order?.status,
      source: 'sip_details',
      next_route: setupStage.route,
    });
    if (setupStage.route === AppRoute.SipCreate) {
      startNewSip();
      return;
    }
    continueSip(order?.investmentOrderId || orderId, setupStage.route);
  }, [order?.investmentOrderId, order?.status, orderId, setupStage]);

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
          onAction={handleBackPress}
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
  const canWithdraw = (investedValue ?? 0) > 0;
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
  const hasTransactions = isLive || isTerminalSipStatus(details.status);
  const isPendingSip = isSip && !!setupStage && setupStage.state !== 'failed';
  const cadence: 'daily' | 'monthly' =
    frequency.toLowerCase() === 'daily' ? 'daily' : 'monthly';
  const goalDraft: GoalDraft | null = details.goal
    ? {
        goal: details.goal,
        targetAmount: details.goalTargetAmount ?? GOAL_TARGET_AMOUNT_DEFAULT,
        targetDate: details.goalTargetDate ?? defaultGoalTargetDate(),
      }
    : null;
  const pendingAmount = details.pendingInvestmentAmount ?? 0;
  const pendingPayments = details.pendingInvestments?.map(toPendingPayment);
  const transitCopy = pendingTransitCopy(pendingAmount, pendingPayments);

  const cancelPendingSetup = async (): Promise<void> => {
    if (isDiscardingOrder.current || !isPendingSip || !orderId) return;
    isDiscardingOrder.current = true;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_SETUP_CANCEL_SUBMITTED, {
      order_status: order?.status,
      stage: setupStage?.stage,
    });
    setSetupCancelError(null);
    try {
      await discardOrder.mutateAsync(orderId);
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_SETUP_CANCEL_SUCCEEDED, {
        order_status: order?.status,
        stage: setupStage?.stage,
      });
      const investmentFlow = useInvestmentOrderFlowStore.getState();
      if (investmentFlow.draft?.investmentOrderId === orderId) {
        investmentFlow.clearInvestmentOrderFlow();
      }
      const sipContext = useWealthSipContextStore.getState();
      if (sipContext.context.investmentOrderId === orderId) {
        sipContext.clearSipOrder();
      }
      pendingExit.current = 'home';
      setIsSetupCancelOpen(false);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order/discard',
        flow: FLOW,
        screen: 'details',
        action: 'discard_setup',
        safePayload: { investment_order_id: orderId },
      });
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_SETUP_CANCEL_FAILED, {
        order_status: order?.status,
        stage: setupStage?.stage,
        error_status: getErrorStatus(error) ?? 0,
      });
      setSetupCancelError('Could not cancel setup. Please try again.');
    } finally {
      isDiscardingOrder.current = false;
    }
  };

  const openSetupCancellation = (): void => {
    haptics.selection();
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_SETUP_CANCEL_OPENED, {
      order_status: order?.status,
      stage: setupStage?.stage,
    });
    setSetupCancelError(null);
    setIsSetupCancelOpen(true);
  };

  const closeSetupCancellation = (): void => {
    if (isDiscardingOrder.current) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_SETUP_CANCEL_KEPT, {
      order_status: order?.status,
      stage: setupStage?.stage,
    });
    setIsSetupCancelOpen(false);
  };

  const openFundDetails = (): void => {
    if (!data.isin) return;
    router.push(fundDetailsRoute(data.isin, { sipId: orderId }));
  };

  const saveGoal = async (draft: GoalDraft): Promise<void> => {
    const fundId = details.fundId ?? data.fund.fundId;
    if (!fundId) {
      setGoalSaveError(copy.goalSaveError);
      return;
    }
    setGoalSaveError(null);
    try {
      await upsertOrder.mutateAsync({
        investmentOrderId: details.investmentOrderId || orderId,
        fundId,
        goal: draft.goal,
        goalTargetDate: draft.targetDate,
        goalTargetAmount: draft.targetAmount,
      });
      setGoalOpen(false);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'details',
        action: 'save_goal',
        safePayload: { investment_order_id: orderId },
      });
      setGoalSaveError(copy.goalSaveError);
    }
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

  const handleWithdrawPress = (): void => {
    if (!canWithdraw) return;
    navigateOnce(() => {
      const withdrawalFlow = useWealthRedemptionFlowStore.getState();
      withdrawalFlow.resetRedemptionFlow();
      withdrawalFlow.setRedemptionDraft({
        sourceKey: details.investmentOrderId || orderId,
      });
      router.push(href(AppRoute.WealthWithdrawAmount));
    });
  };

  return (
    <>
      <Page className="bg-bg-page" contentClassName="gap-6 py-2">
        <PageHeader
          faqPage={isSip ? FAQPage.SIP_DETAILS : FAQPage.ORDER_DETAILS}
          pageName={copy.pageTitle}
          leftContent={<IconButton variant="back" onPress={handleBackPress} />}
        />

        {setupStage ? null : (
          <SipSummaryCard
            alias={fundDisplayName(data.fund, fundName)}
            amount={amount}
            assetClasses={assetClasses}
            amountStatLabel={copy.amountStatLabel ?? 'Instalment'}
            awaitingValueLabel={copy.awaitingFirstValue}
            cadenceLabel={copy.cadenceChipLabel ?? frequency}
            isSip={isSip}
            pendingExpectedDate={
              pendingPayments
                ?.map((payment) => payment.expectedAllotmentAt)
                .filter((date): date is string => !!date)
                .sort()[0] ?? null
            }
            startedStatLabel={copy.startedStatLabel}
            currentValue={currentValue}
            fundName={fundName}
            gainAmount={gain}
            gainPercentage={gainPercentage}
            investedValue={investedValue}
            nextDebitDate={isSip ? resolveNextPaymentDate(details) : null}
            activatedAtDate={resolveWealthCalendarDate(details.activatedAt)}
            transit={
              pendingAmount > 0 ? (
                <GrowStrip
                  title={transitCopy.title}
                  subtitle={transitCopy.subtitle}
                  onPress={() => {
                    logEvent(
                      ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSIT_OPENED,
                      {
                        pending_count: pendingPayments?.length ?? 0,
                        source: 'sip_details',
                      },
                    );
                    setTransitOpen(true);
                  }}
                />
              ) : null
            }
            onOpenFund={data.isin ? openFundDetails : undefined}
          />
        )}
        {setupStage ? (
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
        ) : null}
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
        {goalDraft && !isPendingSip ? (
          <GoalProgressCard
            currentValue={currentValue}
            goal={goalDraft.goal}
            monthlyContribution={
              isSip && isLive ? monthlyFor(cadence, amount) : 0
            }
            targetAmount={goalDraft.targetAmount}
            targetDate={goalDraft.targetDate}
            onEditGoal={() => {
              haptics.selection();
              setGoalSaveError(null);
              setGoalOpen(true);
            }}
          />
        ) : null}
        {!isPendingSip ? (
          <ReturnsComparisonCard
            heading="How it compares"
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
        ) : null}

        <WhatsInsideCard
          allocation={data.fund.allocation}
          instalment={isPendingSip ? amount : undefined}
          title={
            isPendingSip
              ? `Where your ₹${amount}/${frequency.toLowerCase() === 'daily' ? 'day' : 'month'} goes`
              : undefined
          }
        />

        {hasTransactions ? (
          <View className="w-full gap-2">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              Quick actions
            </Text>
            <View className="w-full rounded-xl border-[0.5px] border-border-subtle bg-bg-card px-4">
              <ActionRow
                Icon={List}
                label="View all transactions"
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
            {canCancelSip && copy.cancelPlanAction ? (
              <View className="w-full rounded-xl border-[0.5px] border-border-subtle bg-bg-card px-4">
                <ActionRow
                  Icon={X}
                  label={copy.cancelPlanAction}
                  tone="destructive"
                  onPress={() => {
                    logEvent(
                      ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CANCEL_OPENED,
                    );
                    haptics.warning();
                    setCancelOpen(true);
                  }}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {isPendingSip ? (
          <View className="w-full gap-2 pt-2">
            <Button
              variant="outline"
              size="lg"
              widthStyle="fill"
              className="border-semantic-error"
              textClassName="font-mulish-bold text-semantic-error"
              onPress={openSetupCancellation}
            >
              Cancel setup
            </Button>
            <Text className="text-center font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              Not ready yet? You can cancel any time before the first debit.
            </Text>
          </View>
        ) : null}

        {isLive || canWithdraw ? (
          <PageFooter className="flex-row">
            {canWithdraw ? (
              <Button
                className="flex-1"
                variant="outline"
                size="lg"
                widthStyle="fill"
                onPress={handleWithdrawPress}
              >
                Withdraw
              </Button>
            ) : null}
            {isLive ? (
              <Button
                className="flex-1"
                icon={MoveUpRight}
                iconPosition="left"
                size="lg"
                widthStyle="fill"
                onPress={increaseAmount}
              >
                {(canEditAmount
                  ? copy.editAmountAction
                  : copy.investAgainAction
                ).replace('\n', ' ')}
              </Button>
            ) : null}
          </PageFooter>
        ) : null}
      </Page>

      <TransitDrawer
        amount={pendingAmount}
        error={false}
        loading={pendingPayments === undefined}
        open={transitOpen}
        orders={orders}
        pending={pendingPayments}
        refreshing={refreshing}
        retry={() => void refetch()}
        onClose={() => setTransitOpen(false)}
      />

      {goalDraft && !isPendingSip ? (
        <EditGoalDrawer
          cadence={cadence}
          currentValue={currentValue}
          instalment={isSip && isLive ? amount : 0}
          error={goalSaveError}
          saving={upsertOrder.isPending}
          value={goalDraft}
          visible={goalOpen}
          onClose={() => setGoalOpen(false)}
          onSave={saveGoal}
        />
      ) : null}

      {isPendingSip ? (
        <CancelSetupDrawer
          open={isSetupCancelOpen}
          onClose={closeSetupCancellation}
          onClosed={runPendingExit}
          loading={discardOrder.isPending}
          error={setupCancelError}
          onConfirm={cancelPendingSetup}
          amount={money(amount)}
          frequency={frequency}
          fundName={fundDisplayName(data.fund, fundName)}
        />
      ) : null}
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
