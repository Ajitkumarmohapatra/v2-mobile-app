import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useFundsQuery,
  useInvestmentOrderQuery,
  useUpsertInvestmentOrderMutation,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { FundDetailsResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable } from '@/lib/http';
import type { SipSetupJourney } from '@/lib/navigation/flow-step-policy';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  getDefaultSipDay,
  getFirstInstallmentDate,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';
import { resolveFundAnnualReturn } from '@/lib/wealth/fund-returns';
import {
  isSipOrderLockedForAmountEdit,
  sipLockedBackHref,
} from '@/lib/wealth/sip-back-routing';
import {
  DEFAULT_SIP_GOAL_ID,
  sipGoalIdFromLabel,
  sipGoalLabel,
} from '@/lib/wealth/sip-goals';
import { returnToScreen, sipSetupRoute } from '@/lib/wealth/sip-navigation';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import {
  clearSipOrderContext,
  readSipOrderContext,
  rememberSipOrderContext,
  useInvestmentOrderFlowStore,
} from '@/store/wealth';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildAmountPresets,
  buildInvestmentOrderPayload,
  findFundByIdOrIsin,
  getAmountError,
  getAmountLimits,
  hasMatchingOrderCreatedOn,
  resolveInvestmentMode,
  resolveMonthlyStartDate,
  resolveSelectedFund,
  type InvestmentMode,
} from './sip-create.helpers';

const FLOW = 'sip_create';
const EMPTY_FUNDS: FundDetailsResponse[] = [];
const SAVE_FAILED_COPY =
  "Couldn't save your investment details. Tap Continue to retry.";
const RETRY_FAILED_COPY = "Couldn't refresh this screen. Please try again.";

export const INVESTMENT_MODE_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'monthly' as const, label: 'Monthly' },
  { value: 'lumpsum' as const, label: 'One time' },
];

const MODE_STEP: Record<InvestmentMode, number> = {
  daily: 10,
  monthly: 500,
  lumpsum: 1_000,
};

const MODE_CTA: Record<InvestmentMode, (amount: string) => string> = {
  daily: (amount) => `Set-up ${amount} daily savings`,
  monthly: (amount) => `Set-up ${amount} monthly savings`,
  lumpsum: (amount) => `Invest ${amount} once`,
};

export function useCreateInvestmentOrder(
  routeInvestmentOrderId = '',
  /**
   * Which run of setup this screen is rung 1 of.
   *
   * Read off the route rather than derived, so the answer is the same on a cold
   * start, a resumed navigation state and a browser reload. It is stamped onto
   * the order the moment one exists, which is what carries the seven-step bar
   * through the mandate and the external returns that follow.
   */
  setupJourney?: SipSetupJourney,
) {
  const fundsQuery = useFundsQuery();
  const ordersQuery = useWealthOrdersQuery({ enabled: false });
  const upsertOrder = useUpsertInvestmentOrderMutation();
  const gate = useOnboardingGate();
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const draftBankId = useInvestmentOrderFlowStore(
    (state) => state.draft?.bankId,
  );
  const patchDraft = useInvestmentOrderFlowStore((state) => state.patchDraft);

  const funds = fundsQuery.data ?? EMPTY_FUNDS;
  const [selectedFundId, setSelectedFundId] = useState<string | null>(null);
  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>('daily');
  const [amount, setAmount] = useState(0);
  const [amountExpanded, setAmountExpanded] = useState(false);
  const [goal, setGoal] = useState(DEFAULT_SIP_GOAL_ID);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);
  const [amountShakeSignal, setAmountShakeSignal] = useState(0);
  const [sipDay, setSipDayState] = useState(() => getDefaultSipDay());
  const [duplicateWarningOpen, setDuplicateWarningOpen] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [amountTouched, setAmountTouchedState] = useState(false);
  const navigated = useRef(false);

  const selectedFund = useMemo(
    () => resolveSelectedFund(funds, selectedFundId),
    [funds, selectedFundId],
  );
  const selectedFundDetailsQuery = useFundInDepth(selectedFund?.isin);
  const selectedFundDetails = selectedFundDetailsQuery.data;

  const requestedOrderId = routeInvestmentOrderId.trim();
  const editingOrderQuery = useInvestmentOrderQuery(requestedOrderId, {
    enabled: Boolean(requestedOrderId),
  });
  // A confirmed 404 starts a new order; other read failures keep editing locked.
  const editingOrderMissing =
    Boolean(requestedOrderId) &&
    getErrorStatus(editingOrderQuery.error) === 404;
  const editingOrderId = editingOrderMissing ? '' : requestedOrderId;
  const editingOrder = editingOrderMissing ? undefined : editingOrderQuery.data;
  const editingOrderResolved = Boolean(editingOrder);
  const editingOrderFailed =
    Boolean(editingOrderId) && editingOrderQuery.isError;

  useEffect(() => {
    if (!editingOrderMissing) return;
    if (readSipOrderContext() === requestedOrderId) clearSipOrderContext();
    useOnboardingBootstrapStore
      .getState()
      .forgetRuntimeOrderEvidence(requestedOrderId);
  }, [editingOrderMissing, requestedOrderId]);

  const draftOrderLocked =
    editingOrderFailed || isSipOrderLockedForAmountEdit(editingOrder?.status);

  // Seed the form from the order being edited, once per order. Applied during
  // render so the first frame with the order already shows its values; the
  // normalisation below stands down for that pass and runs on the re-render
  // with the seeded state, so it can never overwrite the seed.
  const [seededOrderId, setSeededOrderId] = useState('');
  const seedingEditedOrder =
    Boolean(editingOrder) && seededOrderId !== editingOrder?.investmentOrderId;
  if (editingOrder && seedingEditedOrder) {
    setSeededOrderId(editingOrder.investmentOrderId);
    setSelectedFundId(editingOrder.fundId?.trim() || null);
    setInvestmentMode(
      resolveInvestmentMode(editingOrder.systematic, editingOrder.frequency),
    );
    setAmount(editingOrder.amount);
    setAmountTouchedState(editingOrder.amount > 0);
    const startDate = editingOrder.startDate
      ? new Date(editingOrder.startDate)
      : null;
    if (startDate && !Number.isNaN(startDate.getTime())) {
      setSipDayState(startDate.getDate());
    }
    const orderGoalId = sipGoalIdFromLabel(editingOrder.goal);
    if (orderGoalId) setGoal(orderGoalId);
  }

  useEffect(() => {
    if (!draftOrderLocked || navigated.current) return;
    navigated.current = true;
    returnToScreen(sipLockedBackHref(editingOrderId));
  }, [draftOrderLocked, editingOrderId]);

  useEffect(() => {
    if (!userHydrated || gate.loading || gate.error || navigated.current)
      return;
    if (userId) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [gate.error, gate.loading, userHydrated, userId]);

  const limits = useMemo(
    () => getAmountLimits(selectedFund, investmentMode),
    [investmentMode, selectedFund],
  );
  const amountPresets = useMemo(
    () => buildAmountPresets(limits, investmentMode),
    [investmentMode, limits],
  );
  const defaultAmount = limits.recommendedAmount;
  const fundOptions = useMemo(
    () =>
      funds.map((fund) => {
        const fundLimits = getAmountLimits(fund, investmentMode);
        const details =
          selectedFund?.isin.toUpperCase() === fund.isin.toUpperCase()
            ? selectedFundDetails
            : undefined;
        const facts = details
          ? [
              details.summary.category,
              details.summary.riskProfile
                ? `${details.summary.riskProfile} risk`
                : '',
              details.summary.returns
                ? `${details.summary.returns}${
                    details.summary.returnsSuffix
                      ? ` ${details.summary.returnsSuffix}`
                      : ''
                  }`
                : '',
            ].filter(Boolean)
          : [];
        return {
          fund,
          minimum: fundLimits.min,
          supported: fundLimits.supported,
          facts,
        };
      }),
    [funds, investmentMode, selectedFund?.isin, selectedFundDetails],
  );

  const annualReturn = useMemo(
    () => resolveFundAnnualReturn(selectedFundDetails),
    [selectedFundDetails],
  );

  const resumeFundUnavailable = Boolean(
    editingOrderId &&
    editingOrderResolved &&
    funds.length > 0 &&
    !findFundByIdOrIsin(funds, editingOrder?.fundId, editingOrder?.isin),
  );

  // Keep the selection on a listed fund; `resolveSelectedFund` falls back to
  // the first one and is stable once it has settled.
  const resolvedFundId = selectedFund?.fundId ?? null;
  if (!seedingEditedOrder && resolvedFundId !== selectedFundId) {
    setSelectedFundId(resolvedFundId);
  }

  // Until the user touches the amount it tracks the fund's recommendation.
  if (
    !seedingEditedOrder &&
    !amountTouched &&
    selectedFund &&
    limits.supported &&
    amount !== defaultAmount
  ) {
    setAmount(defaultAmount);
  }

  // A new fund or cadence brings new limits: an untouched or empty amount
  // takes the recommendation, a typed one is clamped into range.
  const limitsKey = `${investmentMode}:${selectedFundId ?? ''}`;
  const [appliedLimitsKey, setAppliedLimitsKey] = useState(limitsKey);
  if (!seedingEditedOrder && appliedLimitsKey !== limitsKey) {
    setAppliedLimitsKey(limitsKey);
    if (selectedFund && limits.supported) {
      setAmount(
        !amountTouched || amount <= 0
          ? defaultAmount
          : Math.min(Math.max(amount, limits.min), limits.max),
      );
    }
  }

  useEffect(() => {
    if (fundsQuery.isError && fundsQuery.error) {
      logApiError(fundsQuery.error, {
        api: 'wealth/funds',
        flow: FLOW,
        screen: 'create',
        action: 'fetch_funds',
      });
    }
  }, [fundsQuery.error, fundsQuery.isError]);

  // A monthly SIP must sit on a date the fund accepts.
  if (
    !seedingEditedOrder &&
    investmentMode === 'monthly' &&
    limits.supported &&
    limits.allowedDates.length > 0 &&
    !limits.allowedDates.includes(sipDay)
  ) {
    setSipDayState(limits.allowedDates[0]);
  }

  const setSipDay = useCallback(
    (day: number) => {
      setSubmitError(undefined);
      setSipDayState(resolveAllowedSipDay(day, limits.allowedDates));
    },
    [limits.allowedDates],
  );

  const firstInstallmentDate = useMemo(
    () =>
      getFirstInstallmentDate(
        resolveAllowedSipDay(sipDay, limits.allowedDates),
      ),
    [limits.allowedDates, sipDay],
  );

  const setAmountTouched = useCallback((value: number) => {
    setAmountTouchedState(true);
    setSubmitError(undefined);
    setAmount(value);
  }, []);

  const selectFund = useCallback(
    (fundId: string) => {
      const nextFund = funds.find((fund) => fund.fundId === fundId);
      if (!nextFund) return;

      setSubmitError(undefined);
      setSelectedFundId(fundId);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_FUND_SELECTED, {
        is_supported: getAmountLimits(nextFund, investmentMode).supported,
      });
      patchDraft({ fundId, isin: nextFund.isin });
    },
    [funds, investmentMode, patchDraft],
  );

  const amountError = selectedFund ? getAmountError(amount, limits) : undefined;
  const ctaLabel = MODE_CTA[investmentMode](
    `₹${amount.toLocaleString('en-IN')}`,
  );
  const submitting = upsertOrder.isPending || retrying || checkingDuplicate;

  const submissionReady =
    !draftOrderLocked &&
    !resumeFundUnavailable &&
    (!editingOrderId || editingOrderResolved) &&
    userHydrated &&
    Boolean(userId) &&
    !gate.loading &&
    !gate.error &&
    Boolean(selectedFund) &&
    Boolean(selectedFund?.fundId?.trim() || selectedFund?.isin?.trim()) &&
    limits.supported &&
    amount > 0 &&
    !amountError;

  const canSubmit = submissionReady && !submitting;

  const runSubmit = useCallback(async () => {
    if (!selectedFund || !submissionReady) return;

    setSubmitError(undefined);
    /**
     * Captured before the request, checked after it by the store.
     *
     * The order this creates is routing evidence, and evidence written for a
     * user who has since logged out — or for an account that has been replaced
     * by another — must be dropped rather than applied. `setRuntimeOrderEvidence`
     * compares this guard against the live owner and generation and refuses if
     * either moved.
     */
    const ownerGuard = userId
      ? useOnboardingBootstrapStore.getState().ensureOwnerGuard(userId)
      : null;
    const monthlyStartDate = resolveMonthlyStartDate(
      sipDay,
      limits.allowedDates,
    );
    const payload = buildInvestmentOrderPayload({
      investmentOrderId: editingOrderId || null,
      fund: selectedFund,
      amount,
      investmentMode,
      monthlyStartDate,
      goal: sipGoalLabel(goal),
    });

    try {
      const response = await upsertOrder.mutateAsync(payload);
      if (!response.investmentOrderId?.trim()) {
        throw new Error('Investment order response is missing its id');
      }
      const responseIsSip = response.systematic;
      const selectedFrequency =
        investmentMode === 'lumpsum' ? 'daily' : investmentMode;
      const serverFrequency =
        response.frequency === 'daily' || response.frequency === 'monthly'
          ? response.frequency
          : null;
      const responseFrequency = responseIsSip
        ? (serverFrequency ?? selectedFrequency)
        : null;

      patchDraft({
        investmentOrderId: response.investmentOrderId,
        fundId: response.fundId ?? payload.fundId,
        isin: selectedFund.isin,
        amount: response.amount,
        frequency: responseFrequency,
        startDate:
          responseIsSip && investmentMode === 'monthly'
            ? (response.startDate ?? monthlyStartDate)
            : '',
        bankId: response.bankId ?? draftBankId ?? null,
        systematic: responseIsSip,
      });

      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_CONTINUE, {
        is_monthly: investmentMode === 'monthly',
        is_one_time: investmentMode === 'lumpsum',
        is_update: Boolean(editingOrderId),
        is_default_goal: goal === DEFAULT_SIP_GOAL_ID,
      });
      navigated.current = true;
      // Bind the journey to the order the instant the order exists. Every later
      // screen reads it back by this exact id, including the ones a payment or
      // DigiLocker provider hands back with nothing else in the route.
      rememberSipOrderContext(response.investmentOrderId, setupJourney);
      /**
       * Publish the order to the routing checkpoint, not just to the draft.
       *
       * The onboarding gate answers "does this user still owe us the amount
       * step?" purely from `runtimeOrderEvidence`, and the only other writer is
       * the bootstrap coordinator's order fetch — which does not run again just
       * because this screen navigated. Without this line the checkpoint still
       * says "no orders" a moment after one was created, so the very next screen
       * resolves back to `amount` and replaces the user onto it: an endless
       * amount -> PAN -> amount bounce for every first-time signup. The screen
       * that creates the evidence is the one that has to record it.
       */
      useOnboardingBootstrapStore
        .getState()
        .setRuntimeOrderEvidence(ownerGuard, response.investmentOrderId);
      const overrides = { investmentOrderId: response.investmentOrderId };
      const nextStep = gate.resolveStepWith(overrides);
      const bankSelection = sipSetupRoute(
        AppRoute.SipBankAccountSelect,
        response.investmentOrderId,
        setupJourney,
      );
      const next =
        nextStep && nextStep !== 'done'
          ? (gate.resolveRouteWith(overrides) ?? bankSelection)
          : bankSelection;
      router.replace(next);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'create',
        action: editingOrderId ? 'update_order' : 'create_order',
        safePayload: {
          is_monthly: investmentMode === 'monthly',
          is_one_time: investmentMode === 'lumpsum',
          is_update: Boolean(editingOrderId),
          investment_order_id: editingOrderId || null,
        },
      });
      setSubmitError(
        errorCopy(error, {
          api: 'wealth/investment-order',
          fallback: SAVE_FAILED_COPY,
        }),
      );
      haptics.error();
    }
  }, [
    amount,
    submissionReady,
    draftBankId,
    editingOrderId,
    investmentMode,
    gate,
    goal,
    limits.allowedDates,
    patchDraft,
    selectedFund,
    setupJourney,
    sipDay,
    upsertOrder,
    userId,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);

  const runSafeSubmit = useCallback(async () => {
    try {
      await guardedSubmit();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'create',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setSubmitError(SAVE_FAILED_COPY);
      haptics.error();
    }
  }, [guardedSubmit]);

  const submit = useCallback(async () => {
    if (amount <= 0 || amountError) {
      setAmountShakeSignal((signal) => signal + 1);
      haptics.error();
      return;
    }
    if (editingOrderId) {
      await runSafeSubmit();
      return;
    }

    setCheckingDuplicate(true);
    try {
      const { data } = await ordersQuery.refetch();
      const createdToday = hasMatchingOrderCreatedOn(
        data?.data ?? [],
        investmentMode !== 'lumpsum',
      );
      if (createdToday) {
        setDuplicateWarningOpen(true);
        return;
      }
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'create',
        action: 'check_same_day_sip',
        safePayload: {},
      });
    } finally {
      setCheckingDuplicate(false);
    }

    await runSafeSubmit();
  }, [
    amount,
    amountError,
    editingOrderId,
    investmentMode,
    ordersQuery,
    runSafeSubmit,
  ]);

  const confirmDuplicate = useCallback(async () => {
    setDuplicateWarningOpen(false);
    await runSafeSubmit();
  }, [runSafeSubmit]);

  const runRefetch = useCallback(async () => {
    setSubmitError(undefined);
    setRetrying(true);
    const isGateRetry = Boolean(gate.error);
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_RETRY, {
      is_gate_retry: isGateRetry,
    });
    try {
      if (isGateRetry) {
        await gate.retry();
      } else {
        await fundsQuery.refetch({ throwOnError: true });
      }
    } catch (error) {
      logApiError(error, {
        api: isGateRetry ? 'onboarding_gate' : 'wealth/funds',
        flow: FLOW,
        screen: 'create',
        action: 'retry',
        safePayload: { is_gate_retry: isGateRetry },
      });
      setSubmitError(
        errorCopy(error, {
          api: isGateRetry ? 'onboarding_gate' : 'wealth/funds',
          fallback: RETRY_FAILED_COPY,
        }),
      );
      haptics.error();
    } finally {
      setRetrying(false);
    }
  }, [fundsQuery, gate]);

  const guardedRefetch = useSubmitGuard(runRefetch);
  const refetch = useCallback(async () => {
    try {
      await guardedRefetch();
    } catch (error) {
      logApiError(error, {
        api: gate.error ? 'onboarding_gate' : 'wealth/funds',
        flow: FLOW,
        screen: 'create',
        action: 'retry_unexpected',
        safePayload: { unexpected: true },
      });
      setSubmitError(RETRY_FAILED_COPY);
      haptics.error();
    }
  }, [gate.error, guardedRefetch]);

  const fundsUnavailable = isQueryUnavailable(fundsQuery);
  const fetchErrorValue = gate.error ? gate.errorCause : fundsQuery.error;
  const hasFetchError = Boolean(gate.error) || fundsUnavailable;

  return {
    loading:
      !userHydrated ||
      gate.loading ||
      (fundsQuery.data === undefined && fundsQuery.isLoading) ||
      (Boolean(editingOrderId) &&
        editingOrderQuery.data === undefined &&
        editingOrderQuery.isLoading),
    refreshing: retrying || (fundsQuery.isFetching && !fundsQuery.isLoading),
    fetchError: hasFetchError,
    fetchErrorTitle: gate.error ? "Couldn't continue" : "Couldn't load funds",
    fetchErrorMessage:
      gate.error ??
      errorCopy(fetchErrorValue, {
        api: 'wealth/funds',
        fallback: 'Check your connection and try again.',
      }),
    empty:
      fundsQuery.data !== undefined && !hasFetchError && funds.length === 0,
    refetch,
    funds,
    fundOptions,
    selectedFund,
    selectedFundId,
    selectFund,
    amountPresets,
    amountMin: limits.supported ? limits.min : 0,
    amountMax: limits.max,
    amountStep: MODE_STEP[investmentMode],
    selectedFundDetails,
    annualReturn,
    sipDay,
    setSipDay,
    allowedSipDates: limits.allowedDates,
    firstInstallmentDate,
    resumeFundUnavailable,
    investmentMode,
    setInvestmentMode: (value: InvestmentMode) => {
      setSubmitError(undefined);
      setAmountTouchedState(false);
      setInvestmentMode(value);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_FREQUENCY_SELECTED, {
        is_monthly: value === 'monthly',
        is_one_time: value === 'lumpsum',
      });
    },
    amount,
    setAmount: setAmountTouched,
    amountExpanded,
    setAmountExpanded,
    amountError,
    amountShakeSignal,
    goal,
    setGoal: (value: string) => {
      setSubmitError(undefined);
      setGoal(value);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_GOAL_SELECTED, {
        is_default_goal: value === DEFAULT_SIP_GOAL_ID,
      });
    },
    ctaLabel,
    canSubmit,
    submitting,
    submitError,
    submit,
    duplicateWarningOpen,
    dismissDuplicateWarning: () => setDuplicateWarningOpen(false),
    confirmDuplicate,
  };
}
