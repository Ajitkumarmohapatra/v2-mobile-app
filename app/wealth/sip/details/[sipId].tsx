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
  activityTransactionsRoute,
  AppRoute,
  fundDetailsRoute,
  href,
  parseReturnToParam,
  sipCancellationRoute,
} from '@/lib/routes';
import { FD_BENCHMARK } from '@/lib/wealth/benchmarks';
import { toAllocationSlices } from '@/lib/wealth/fund-allocation';
import { resolveFundAnnualReturn } from '@/lib/wealth/fund-returns';
import { classifyMandateLookup } from '@/lib/wealth/mandate-status';
import { formatNextPaymentDate } from '@/lib/wealth/next-payment-date';
import {
  continueSip,
  sipInvestmentOrderRoute,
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

/** Shown when the fund publishes no return of its own. */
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

function FundDetailFlow() {
  const { sipId, returnTo } = useLocalSearchParams<{
    sipId?: string;
    returnTo?: string;
  }>();
  const orderId = typeof sipId === 'string' ? sipId.trim() : '';
  const { state, order, refreshing, refetch } = useSipFundDetails(orderId);
  const [cancelOpen, setCancelOpen] = useState(false);
  /**
   * Where the cancel drawer is sending the user, held until it has closed.
   *
   * Navigating from the buttons' own handlers is what left the user on a black
   * screen: the drawer is a React Native `Modal`, so it is still presented over
   * its own native window while the sheet plays its exit, and a native-stack
   * push underneath one attaches to a view controller that is being torn down.
   * The drawer reports when it is genuinely gone, and the move happens then.
   */
  const pendingExit = useRef<'cancel' | 'home' | null>(null);
  const runPendingExit = useCallback(() => {
    const exit = pendingExit.current;
    pendingExit.current = null;
    if (exit === 'cancel') router.push(sipCancellationRoute(orderId));
    else if (exit === 'home') router.replace(href(AppRoute.Home));
  }, [orderId]);
  /**
   * The dashboard is this page's default parent — it is pushed from the home
   * SIP cards and replaced into from fund details, and every setup step that
   * sits "behind" it in the stack is one this order has already moved past.
   *
   * The full SIP list is the exception, and says so in the route: it pushes
   * this page from a screen the user genuinely came from, so sending them to
   * the dashboard skipped the list they were reading.
   */
  const { onBack } = useScreenBack(
    parseReturnToParam(returnTo) ?? href(AppRoute.Home),
  );

  // This order's own mandate, by its own ID. `mandate_pending` is the one status
  // that cannot say whether the bank has answered yet, so it is the only one
  // worth the extra call.
  //
  // Read from the order rather than from `state === 'ready'`: whether this SIP
  // has a mandate has nothing to do with whether its *fund* could be looked up,
  // and tying the two meant a failed funds read also took away the answer to
  // "what is this SIP waiting on" — the one thing the user came here for.
  const orderStatus = order?.status ?? null;
  const needsMandateLookup =
    orderStatus === 'bank_linked' || orderStatus === 'mandate_pending';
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
  const needsPostMandateReadiness =
    orderStatus === 'consent_pending' || mandateLookup === 'approved';
  const additionalDetailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: needsPostMandateReadiness,
  });
  // Read on its own condition, never derived from the details gate: a user can
  // owe details with KYC already done, or the reverse.
  const kycQuery = useWealthKycEvaluationQuery({
    enabled: needsPostMandateReadiness,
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

  // The fund's own fact sheet — its published return and who runs it. Shared
  // cache with the fund-details screen, so opening it from here is warm.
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
      // `detail`, not `safePayload`: the payload sanitiser keeps only booleans
      // and counts, so the state kind — the single fact that separates a failed
      // read from an unresolvable fund — was dropped before it ever left the
      // device, and every one of these arrived in PostHog indistinguishable.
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

  /**
   * What this order is waiting on and where it resumes.
   *
   * `getSipStageModel` is the single status → next-action policy in the app,
   * and this is the only screen that can feed it: the mandate, details and KYC
   * reads above are what turn a status into an exact step. There is no backend
   * `nextAction`, so this is the authority — and it is fed the order's *own*
   * mandate status, never a user-level one.
   *
   * The dashboard cards deliberately do not call it. Without these reads it
   * answers "Resolving next step", so a list card names the milestone its
   * status proves and sends the user here for the step itself.
   *
   * Resolved above the fund gates on purpose. Continuing a SIP needs the order
   * and nothing else; hiding the CTA behind a fund lookup turned "we could not
   * reach the funds list" into "this SIP can no longer be continued", which is
   * the one thing this screen exists to make possible.
   */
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
        })
      : null;

  const continueSetup = useCallback((): void => {
    if (!setupStage?.route) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_DETAILS_CONTINUE, {
      stage: setupStage.stage,
    });
    /**
     * A failed order's CTA starts a *new* SIP, not a return to this one.
     *
     * The stage model points at the amount screen, which is right about the
     * destination and wrong about the identity: that screen refuses to edit an
     * order past `amount_selected` and bounces straight back here, so carrying
     * this order's id made the button do nothing at all. `startNewSip` is what
     * the copy already promises, and it clears the previous order's state on
     * the way so the fresh flow cannot inherit it.
     */
    if (setupStage.route === AppRoute.SipCreate) {
      startNewSip();
      return;
    }
    continueSip(order?.investmentOrderId || orderId, setupStage.route);
  }, [order?.investmentOrderId, orderId, setupStage]);

  /** The resume action, for the states that can offer nothing else. */
  const resumeAction = setupStage?.route
    ? { label: setupStage.ctaLabel ?? 'Continue setup', onPress: continueSetup }
    : undefined;

  if (state.kind === 'invalid') {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Go back"
          description="Open this SIP again from your dashboard."
          title="SIP details unavailable"
          onAction={onBack}
        />
      </Page>
    );
  }

  // Nothing below renders until every dependency has resolved: a partially
  // loaded screen would have to invent the numbers it is missing.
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
          description="Check your connection and try again."
          loading={refreshing}
          title="Could not load SIP details"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  /*
    A read this screen depends on failed, or the fund is genuinely unmapped.
    Either way the *order* is readable, so this is a fund problem and not a SIP
    problem — and if that SIP is mid-setup, the step it is waiting on is still
    the most useful thing on the screen. Withholding it was how a rate-limited
    funds list, or an order whose ISIN had not been written back yet, turned
    into a SIP the user could look at but not continue.
  */
  if (state.kind === 'lookup-error' || state.kind === 'fund-unavailable') {
    /*
      "No longer offered" is a claim about a live SIP's fund, and it is only
      ever true of one. An order still in setup has not been mapped *yet* —
      core-server writes the ISIN onto the list row, which a freshly created
      order has not been read back with — so telling that user their fund was
      withdrawn describes the wrong thing entirely, right at the moment they
      were trying to finish setting it up.
    */
    const unmapped = state.kind === 'fund-unavailable' && !setupStage;
    return (
      <Page className="bg-bg-page" contentClassName="gap-6">
        <FeedbackState
          actionLabel="Retry"
          description={
            unmapped
              ? 'This fund is no longer offered or is not mapped to your SIP. Your investment is unaffected — contact support if this persists.'
              : `We couldn't load this SIP's fund details just now. Your investment is unaffected${
                  resumeAction ? ', and you can carry on setting it up' : ''
                }.`
          }
          loading={refreshing}
          title={unmapped ? 'Fund unavailable' : "Couldn't load fund details"}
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
  const frequency = details.frequency?.trim() || 'daily';
  const nextPayment = formatNextPaymentDate(details);
  const annualReturn = resolveFundAnnualReturn(fundSheet.data);
  // The line under the fund's name on the order card: the buckets it actually
  // holds, largest first — the same order the split below it is drawn in.
  const assetClasses = toAllocationSlices(data.fund.allocation)
    .sort((a, b) => b.percent - a.percent)
    .map((slice) => slice.label);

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
  const isLive = getSipLifecyclePhase(details.status) === 'live';
  // Stopping a live SIP is a support hand-off, so this only asks the policy
  // whether there is a schedule left to stop — a legacy paused row has none.
  const canCancelThisSip = getSipCapabilities(details.status).canCancelSip;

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
    <>
      <Page className="bg-bg-page" contentClassName="gap-6 py-2">
        <PageHeader
          faqPage={FAQPage.SIP_DETAILS}
          pageName="SIP details"
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />

        <SipOrderCard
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
          onContinueSetup={continueSetup}
          onOpenFund={data.isin ? openFundDetails : undefined}
        />
        {setupResolutionError ? (
          <View className="w-full gap-2  rounded-xl bg-semantic-error-bg p-4">
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              We couldn&apos;t resolve the current setup step. Your SIP is
              unaffected; check your connection and retry.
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
                  label: canEditThisOrdersAmount
                    ? 'Increase\namount'
                    : 'Invest\nmore',
                  Icon: MoveUpRight,
                  onPress: increaseAmount,
                },
                ...(canCancelThisSip
                  ? [
                      {
                        label: 'Cancel plan',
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
                  className="h-20 flex-1  justify-center rounded-xl border-[0.5px] border-border bg-bg-card p-4"
                  onPress={action.onPress}
                >
                  <View className="flex-row items-center gap-2">
                    <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
                      <NativeWindLucideIcon
                        className="text-brand-icons"
                        icon={action.Icon}
                        size={16}
                      />
                    </View>
                    <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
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
                  activityTransactionsRoute({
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

export default function FundDetailScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="details">
      <FundDetailFlow />
    </ErrorBoundary>
  );
}
