import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useFundsQuery,
  useInvestmentOrderQuery,
  useUpsertInvestmentOrderMutation,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  FundDetailsResponse,
  FundInDepthDetails,
} from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  formatStartDate,
  getDefaultSipDay,
  getFirstInstallmentDate,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';
import {
  resolveFundAnnualReturn,
  type FundAnnualReturn,
} from '@/lib/wealth/fund-returns';
import {
  isSipOrderLockedForAmountEdit,
  sipLockedBackHref,
} from '@/lib/wealth/sip-back-routing';
import {
  DEFAULT_SIP_GOAL_ID,
  sipGoalIdFromLabel,
  sipGoalLabel,
} from '@/lib/wealth/sip-goals';
import {
  returnToScreen,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildAmountPresets,
  buildInvestmentOrderPayload,
  findFundByIdOrIsin,
  getAmountError,
  getAmountLimits,
  resolveMonthlyStartDate,
  resolveSelectedFund,
  type AmountPresetOption,
  type SipFrequency,
} from './sip-create.helpers';

const FLOW = 'sip_create';
const EMPTY_FUNDS: FundDetailsResponse[] = [];
const SAVE_FAILED_COPY =
  "Couldn't save your investment details. Tap Continue to retry.";
const RETRY_FAILED_COPY = "Couldn't refresh this screen. Please try again.";

export const SIP_FREQUENCY_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'monthly' as const, label: 'Monthly' },
];

/**
 * How far one −/+ press moves the amount. Monthly figures are ~30× daily
 * ones, so a ₹10 step there would take a hundred presses to be felt.
 */
const FREQUENCY_STEP: Record<SipFrequency, number> = {
  daily: 10,
  monthly: 500,
};

const FREQUENCY_CTA: Record<SipFrequency, (amount: string) => string> = {
  daily: (amount) => `Set-up ${amount} daily savings`,
  monthly: (amount) => `Set-up ${amount} monthly savings`,
};

export interface UseCreateSip {
  loading: boolean;
  refreshing: boolean;
  fetchError: boolean;
  fetchErrorTitle: string;
  fetchErrorMessage: string;
  empty: boolean;
  refetch: () => Promise<void>;
  funds: FundDetailsResponse[];
  fundOptions: {
    fund: FundDetailsResponse;
    minimum: number;
    supported: boolean;
    /** Fact sheet for this fund, absent when it publishes none. */
    details: FundInDepthDetails | undefined;
    /** Category · risk · return, from the fact sheet. Empty when unavailable. */
    facts: string[];
  }[];
  selectedFund: FundDetailsResponse | undefined;
  selectedFundId: string | null;
  selectFund: (fundId: string) => void;
  selectedFundMinimum: number;
  /** Chip values for the amount row — always inside the selected fund's range. */
  amountPresets: AmountPresetOption[];
  /** Lowest amount the selected fund accepts, for the stepper's floor. */
  amountMin: number;
  /** Highest amount the selected fund accepts. `Infinity` when uncapped. */
  amountMax: number;
  /** How much one −/+ press moves the amount, per frequency. */
  amountStep: number;
  frequency: SipFrequency;
  setFrequency: (value: SipFrequency) => void;
  /** Fact sheet for the selected fund. Undefined when it publishes none. */
  selectedFundDetails: FundInDepthDetails | undefined;
  /**
   * Rate every figure on this screen is illustrated at — the selected fund's
   * own published return, or the house assumption when it has none.
   */
  annualReturn: FundAnnualReturn;
  /** Day of month a monthly SIP debits on. */
  sipDay: number;
  setSipDay: (day: number) => void;
  /** Days this fund allows. Empty means any day. */
  allowedSipDates: number[];
  /** When the first monthly instalment would land, given `sipDay`. */
  firstInstallmentDate: Date;
  /** The routed order's fund is not in the current list — editing is blocked. */
  resumeFundUnavailable: boolean;
  amount: number;
  setAmount: (value: number) => void;
  amountExpanded: boolean;
  setAmountExpanded: (value: boolean) => void;
  amountError: string | undefined;
  amountShakeSignal: number;
  goal: string;
  setGoal: (value: string) => void;
  ctaLabel: string;
  canSubmit: boolean;
  submitting: boolean;
  submitError: string | undefined;
  submit: () => Promise<void>;
  /** A SIP was already created today; confirm before creating another. */
  duplicateWarningOpen: boolean;
  dismissDuplicateWarning: () => void;
  confirmDuplicate: () => Promise<void>;
}

/**
 * Invest amount/fund step. Fetches every active fund, owns selection and amount
 * validation, creates the backend investment order, persists its returned ID,
 * then continues to PAN. The screen only renders this state.
 */
export function useCreateSip(routeInvestmentOrderId = ''): UseCreateSip {
  const fundsQuery = useFundsQuery();
  // Only read on submit, to answer "did this user already start a SIP today?".
  const ordersQuery = useWealthOrdersQuery({ enabled: false });
  const upsertOrder = useUpsertInvestmentOrderMutation();
  const gate = useOnboardingGate();
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const draft = useInvestmentOrderFlowStore((state) => state.draft);
  const patchDraft = useInvestmentOrderFlowStore((state) => state.patchDraft);

  const funds = fundsQuery.data ?? EMPTY_FUNDS;
  const [selectedFundId, setSelectedFundId] = useState<string | null>(null);
  const [frequency, setFrequency] = useState<SipFrequency>('daily');
  const [amount, setAmount] = useState(0);
  const [amountExpanded, setAmountExpanded] = useState(false);
  const [goal, setGoal] = useState(DEFAULT_SIP_GOAL_ID);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);
  const [amountShakeSignal, setAmountShakeSignal] = useState(0);
  const [sipDay, setSipDayState] = useState(() => getDefaultSipDay());
  const [duplicateWarningOpen, setDuplicateWarningOpen] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const amountTouched = useRef(false);
  const navigated = useRef(false);

  const selectedFund = useMemo(
    () => resolveSelectedFund(funds, selectedFundId),
    [funds, selectedFundId],
  );
  // The screen illustrates only the selected fund. Fetching one fact sheet per
  // card on mount turned a fund list into an unbounded request fan-out.
  const selectedFundDetailsQuery = useFundInDepth(selectedFund?.isin);
  const selectedFundDetails = selectedFundDetailsQuery.data;

  // The order this screen may edit comes from the route and nowhere else.
  //
  // The persisted draft used to fill in here, which is how a *new* SIP could be
  // submitted carrying the previous order's ID: the backend read that as an
  // update and moved order A to the new amount while A's approved mandate stayed
  // attached to it. Without an explicit ID this screen can only create.
  const editingOrderId = routeInvestmentOrderId.trim();
  const editingOrderQuery = useInvestmentOrderQuery(editingOrderId, {
    enabled: Boolean(editingOrderId),
  });
  const editingOrder = editingOrderQuery.data;
  const editingOrderResolved = Boolean(editingOrder);
  const editingOrderFailed =
    Boolean(editingOrderId) && editingOrderQuery.isError;

  // Fail closed on server status. Once the order is past `amount_selected` its
  // amount belongs to a mandate the bank has been asked to approve, so it may no
  // longer be edited here. An order we could not read at all counts as locked
  // too: an unknown status must never be treated as an editable one.
  const draftOrderLocked =
    editingOrderFailed || isSipOrderLockedForAmountEdit(editingOrder?.status);

  /**
   * Edit fields come from the routed order, never from another persisted draft.
   *
   * Seeding from the draft meant opening a *fresh* SIP inherited the previous
   * order's fund and amount, and opening an existing order showed whatever the
   * draft last held rather than what the server actually has.
   */
  const seededOrderId = useRef('');
  useEffect(() => {
    if (
      !editingOrder ||
      seededOrderId.current === editingOrder.investmentOrderId
    )
      return;
    seededOrderId.current = editingOrder.investmentOrderId;
    setSelectedFundId(editingOrder.fundId?.trim() || null);
    setFrequency(
      editingOrder.frequency?.toLowerCase() === 'monthly' ? 'monthly' : 'daily',
    );
    setAmount(editingOrder.amount);
    amountTouched.current = editingOrder.amount > 0;
    // Resume on the day the order already debits on, not on a fresh default.
    const startDate = editingOrder.startDate
      ? new Date(editingOrder.startDate)
      : null;
    if (startDate && !Number.isNaN(startDate.getTime())) {
      setSipDayState(startDate.getDate());
    }
    // A goal the backend has no chip for (free text, or a renamed one) leaves
    // the row on its default rather than silently selecting the wrong chip.
    const orderGoalId = sipGoalIdFromLabel(editingOrder.goal);
    if (orderGoalId) setGoal(orderGoalId);
  }, [editingOrder]);

  useEffect(() => {
    if (!draftOrderLocked || navigated.current) return;
    navigated.current = true;
    // Back to *that order's* page, not Home: Home loses which SIP the user was
    // looking at, and invites them to re-enter the flow as if it were new.
    returnToScreen(sipLockedBackHref(editingOrderId));
  }, [draftOrderLocked, editingOrderId]);

  /**
   * The only redirect this screen owns is "no session".
   *
   * It used to bounce anyone the gate placed elsewhere back into onboarding,
   * which was right while the amount step was mandatory. It no longer is: a
   * user can open this screen at any point, create their order, and carry it
   * through whatever onboarding they still owe us.
   */
  useEffect(() => {
    if (!userHydrated || gate.loading || gate.error || navigated.current)
      return;
    if (userId) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [gate.error, gate.loading, userHydrated, userId]);

  const limits = useMemo(
    () => getAmountLimits(selectedFund, frequency),
    [frequency, selectedFund],
  );
  const fundOptions = useMemo(
    () =>
      funds.map((fund) => {
        const fundLimits = getAmountLimits(fund, frequency);
        const details =
          selectedFund?.isin.toUpperCase() === fund.isin.toUpperCase()
            ? selectedFundDetails
            : undefined;
        // What the fund actually competes on. Every value is the backend's own
        // display string — nothing is reformatted, and a fund with no fact
        // sheet simply shows fewer facts rather than invented ones.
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
          details,
          facts,
        };
      }),
    [frequency, funds, selectedFund?.isin, selectedFundDetails],
  );

  // One rate for every figure on this screen — the horizons, the "could grow
  // to" line and the comparison bar — so a fund switch moves all of them
  // together and none of them can contradict another.
  const annualReturn = useMemo(
    () => resolveFundAnnualReturn(selectedFundDetails),
    [selectedFundDetails],
  );

  /**
   * The routed order's fund is not in the current list.
   *
   * Submitting would upsert that order against whichever fund the screen fell
   * back to — silently moving a live order to a different scheme. Blocked, and
   * surfaced to the user, exactly as V1 did.
   */
  const resumeFundUnavailable = Boolean(
    editingOrderId &&
    editingOrderResolved &&
    funds.length > 0 &&
    !findFundByIdOrIsin(funds, editingOrder?.fundId, editingOrder?.isin),
  );

  useEffect(() => {
    const resolved = resolveSelectedFund(funds, selectedFundId);
    const nextId = resolved?.fundId ?? null;
    if (nextId !== selectedFundId) setSelectedFundId(nextId);
  }, [funds, selectedFundId]);

  useEffect(() => {
    if (!amountTouched.current && selectedFund && limits.supported) {
      setAmount(limits.min);
    }
  }, [limits.min, limits.supported, selectedFund]);

  // Switching frequency/fund changes the valid range. Pull an already-entered
  // amount back into it so the user never lands on a blocked CTA with a
  // "Minimum is ₹X" error they have to fix by hand.
  const limitsKey = `${frequency}:${selectedFundId ?? ''}`;
  const previousLimitsKey = useRef(limitsKey);
  useEffect(() => {
    if (previousLimitsKey.current === limitsKey) return;
    previousLimitsKey.current = limitsKey;
    if (!selectedFund || !limits.supported) return;

    setAmount((current) => {
      if (!amountTouched.current || current <= 0) return limits.min;
      return Math.min(Math.max(current, limits.min), limits.max);
    });
  }, [limits.max, limits.min, limits.supported, limitsKey, selectedFund]);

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

  // A fund that only debits on certain days must not be left holding a day it
  // rejects — the order would be created with a date it can never debit on.
  useEffect(() => {
    if (frequency !== 'monthly' || !limits.supported) return;
    if (!limits.allowedDates.length) return;
    if (limits.allowedDates.includes(sipDay)) return;
    setSipDayState(limits.allowedDates[0]);
  }, [frequency, limits.allowedDates, limits.supported, sipDay]);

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
    amountTouched.current = true;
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
        is_supported: getAmountLimits(nextFund, frequency).supported,
      });
      // The draft is a display mirror only — it no longer decides which order
      // gets submitted, so fund selection has no order identity to clear here.
      patchDraft({ fundId, isin: nextFund.isin });
    },
    [frequency, funds, patchDraft],
  );

  const amountError = selectedFund ? getAmountError(amount, limits) : undefined;
  const amountPresets = useMemo(() => buildAmountPresets(limits), [limits]);
  const ctaLabel = FREQUENCY_CTA[frequency](
    `₹${amount.toLocaleString('en-IN')}`,
  );
  const submitting = upsertOrder.isPending || retrying || checkingDuplicate;

  /**
   * Whether this screen holds a submittable order — the domain facts only.
   *
   * Deliberately excludes `submitting`. That flag exists to disable the button
   * while work is in flight, and folding it in here made the submit path check
   * its own "is a submission running?" state on the way in: the same-day check
   * sets `checkingDuplicate` before calling submit, so by the time submit ran
   * the very flag it was gating on had already been flipped by its own caller,
   * and the tap silently did nothing.
   */
  const submissionReady =
    !draftOrderLocked &&
    !resumeFundUnavailable &&
    // An edit cannot be submitted until we have read the order back. Submitting
    // against an unloaded order means submitting against an unknown status.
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

  /** What the CTA reads: submittable, and nothing already running. */
  const canSubmit = submissionReady && !submitting;

  const runSubmit = useCallback(async () => {
    if (!selectedFund || !submissionReady) return;

    setSubmitError(undefined);
    // The day the user actually picked, pushed out far enough for the mandate
    // to register. Never today: the previous version scanned from offset 0, so
    // a monthly SIP could be created to debit the same day it was set up.
    const monthlyStartDate = resolveMonthlyStartDate(
      sipDay,
      limits.allowedDates,
    );
    const payload = buildInvestmentOrderPayload({
      investmentOrderId: editingOrderId || null,
      fund: selectedFund,
      amount,
      frequency,
      monthlyStartDate,
      // The chip's own label travels, so every screen after this one — and the
      // backend record — hold the same string the user tapped, emoji included.
      goal: sipGoalLabel(goal),
    });

    try {
      const response = await upsertOrder.mutateAsync(payload);
      if (!response.investmentOrderId?.trim()) {
        throw new Error('Investment order response is missing its id');
      }
      const responseFrequency =
        response.frequency === 'daily' || response.frequency === 'monthly'
          ? response.frequency
          : frequency;

      patchDraft({
        investmentOrderId: response.investmentOrderId,
        fundId: response.fundId ?? payload.fundId,
        isin: selectedFund.isin,
        amount: response.amount,
        frequency: responseFrequency,
        startDate:
          response.startDate ??
          (frequency === 'monthly' ? monthlyStartDate : ''),
        bankId: response.bankId ?? draft?.bankId ?? null,
        systematic: true,
      });

      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_CONTINUE, {
        is_monthly: frequency === 'monthly',
        is_update: Boolean(editingOrderId),
        is_default_goal: goal === DEFAULT_SIP_GOAL_ID,
      });
      navigated.current = true;
      /**
       * Where this user belongs now that the order exists — decided by the same
       * rule every other screen uses, with the one fact only this screen knows
       * folded in.
       *
       * It used to hardcode "PAN unless the gate says done", which was a second
       * opinion about onboarding: the gate had not seen the new order yet, so
       * the PAN screen it navigated to asked the gate, was told the user still
       * owed the amount step, and replaced straight back here. The user landed
       * on the screen they had just completed, with the order already created.
       */
      // The id is the whole answer: it proves the amount step is done and
      // names the order every step after it is scoped to.
      const overrides = { investmentOrderId: response.investmentOrderId };
      const nextStep = gate.resolveStepWith(overrides);
      // A user who owes onboarding nothing is not "done" here — they are
      // mid-SIP, and their next step is this order's bank selection, never
      // Home. Onboarding steps carry the same order id into themselves.
      const bankSelection = sipInvestmentOrderRoute(
        AppRoute.SipBankAccountSelect,
        response.investmentOrderId,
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
          is_monthly: frequency === 'monthly',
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
    draft?.bankId,
    editingOrderId,
    frequency,
    gate,
    goal,
    limits.allowedDates,
    patchDraft,
    selectedFund,
    sipDay,
    upsertOrder,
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

  /**
   * Creating a second SIP on the same day is legitimate, but far more often it
   * is someone who did not realise the first one went through. Nothing else in
   * the app stops it — core-server happily creates another order — so ask.
   *
   * Only for a *new* SIP: an edit resumes an order that already exists.
   */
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
      const today = formatStartDate(new Date());
      const createdToday = (data?.data ?? []).some(
        (order) =>
          order.createdAt &&
          formatStartDate(new Date(order.createdAt)) === today,
      );
      if (createdToday) {
        setDuplicateWarningOpen(true);
        return;
      }
    } catch (error) {
      // A failed check must not block a legitimate SIP — the guard is advisory.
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
  }, [amount, amountError, editingOrderId, ordersQuery, runSafeSubmit]);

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
      // Editing: the screen must not render the amount stepper before the
      // order's own values have arrived, or the user edits a placeholder.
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
    selectedFundMinimum: limits.min,
    /** Chip values for the amount row — always inside the fund's range. */
    amountPresets,
    /** Bounds for the −/+ stepper, so it cannot step outside the range. */
    amountMin: limits.supported ? limits.min : 0,
    amountMax: limits.max,
    amountStep: FREQUENCY_STEP[frequency],
    selectedFundDetails,
    annualReturn,
    sipDay,
    setSipDay,
    allowedSipDates: limits.allowedDates,
    firstInstallmentDate,
    resumeFundUnavailable,
    frequency,
    setFrequency: (value) => {
      setSubmitError(undefined);
      setFrequency(value);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_FREQUENCY_SELECTED, {
        is_monthly: value === 'monthly',
      });
    },
    amount,
    setAmount: setAmountTouched,
    amountExpanded,
    setAmountExpanded,
    amountError,
    amountShakeSignal,
    goal,
    setGoal: (value) => {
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
