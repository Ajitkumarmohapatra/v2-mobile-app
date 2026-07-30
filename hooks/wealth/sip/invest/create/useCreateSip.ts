import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { router } from 'expo-router';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  useInvestmentOrderQuery,
  useUpsertInvestmentOrderMutation,
  WEALTH_QUERY_KEYS,
} from '@/api/queries/wealth/useWealthQueries';
import { isOrderSetupLockedError } from '@/api/services/wealth/sip-status-policy';
import type { FundDetailsResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  isSipOrderLockedForAmountEdit,
  sipLockedBackHref,
} from '@/lib/wealth/sip-back-routing';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-navigation';
import { useUserStore } from '@/store/user';
import { useQueryClient } from '@tanstack/react-query';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import {
  buildAmountPresets,
  buildInvestmentOrderPayload,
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
  frequency: SipFrequency;
  setFrequency: (value: SipFrequency) => void;
  amount: number;
  setAmount: (value: number) => void;
  amountExpanded: boolean;
  setAmountExpanded: (value: boolean) => void;
  amountError: string | undefined;
  goal: string;
  setGoal: (value: string) => void;
  ctaLabel: string;
  canSubmit: boolean;
  submitting: boolean;
  submitError: string | undefined;
  submit: () => Promise<void>;
}

/**
 * Invest amount/fund step. Fetches every active fund, owns selection and amount
 * validation, creates the backend investment order, persists its returned ID,
 * then continues to PAN. The screen only renders this state.
 */
export function useCreateSip(routeInvestmentOrderId = ''): UseCreateSip {
  const queryClient = useQueryClient();
  const fundsQuery = useFundsQuery();
  const upsertOrder = useUpsertInvestmentOrderMutation();
  const gate = useOnboardingGate();
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const draft = useInvestmentOrderFlowStore((state) => state.draft);
  const patchDraft = useInvestmentOrderFlowStore((state) => state.patchDraft);

  const funds = fundsQuery.data ?? EMPTY_FUNDS;
  const initialFrequency: SipFrequency =
    draft?.frequency === 'monthly' ? 'monthly' : 'daily';
  const [selectedFundId, setSelectedFundId] = useState<string | null>(
    draft?.fundId ?? null,
  );
  const [frequency, setFrequency] = useState<SipFrequency>(initialFrequency);
  const [amount, setAmount] = useState(draft?.amount ?? 0);
  const [amountExpanded, setAmountExpanded] = useState(false);
  const [goal, setGoal] = useState('freedom');
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);
  const amountTouched = useRef(Boolean(draft?.amount));
  const navigated = useRef(false);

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
  // Fail closed on server status: once the order is past `amount_selected` its
  // amount belongs to a mandate the bank has been asked to approve, and
  // core-server rejects the edit with `ORDER_SETUP_LOCKED`. Server truth, not
  // local state — it is the only answer that survives a reinstall or a restart.
  const draftOrderLocked = isSipOrderLockedForAmountEdit(
    editingOrderQuery.data?.status,
  );

  useEffect(() => {
    if (!draftOrderLocked || navigated.current) return;
    navigated.current = true;
    // Back to *that order's* page, not Home: Home loses which SIP the user was
    // looking at, and invites them to re-enter the flow as if it were new.
    router.replace(sipLockedBackHref(editingOrderId));
  }, [draftOrderLocked, editingOrderId]);

  useEffect(() => {
    if (!userHydrated || gate.loading || gate.error || navigated.current)
      return;
    if (!userId) {
      navigated.current = true;
      router.replace(href(AppRoute.SignupVerifyMobile));
      return;
    }
    if (!gate.step || gate.step === 'invest-amount' || gate.step === 'done') {
      return;
    }
    if (!gate.route) return;
    navigated.current = true;
    router.replace(gate.route);
  }, [gate.error, gate.loading, gate.route, gate.step, userHydrated, userId]);

  const selectedFund = useMemo(
    () => resolveSelectedFund(funds, selectedFundId),
    [funds, selectedFundId],
  );
  const limits = useMemo(
    () => getAmountLimits(selectedFund, frequency),
    [frequency, selectedFund],
  );
  const fundOptions = useMemo(
    () =>
      funds.map((fund) => {
        const fundLimits = getAmountLimits(fund, frequency);
        return {
          fund,
          minimum: fundLimits.min,
          supported: fundLimits.supported,
        };
      }),
    [frequency, funds],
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
      patchDraft({
        investmentOrderId:
          draft?.investmentOrderId && draft.fundId !== fundId
            ? null
            : draft?.investmentOrderId,
        bankId:
          draft?.investmentOrderId && draft.fundId !== fundId
            ? null
            : draft?.bankId,
        fundId,
        isin: nextFund.isin,
      });
    },
    [
      draft?.bankId,
      draft?.fundId,
      draft?.investmentOrderId,
      frequency,
      funds,
      patchDraft,
    ],
  );

  const amountError = selectedFund ? getAmountError(amount, limits) : undefined;
  const amountPresets = useMemo(() => buildAmountPresets(limits), [limits]);
  const ctaLabel = FREQUENCY_CTA[frequency](
    `₹${amount.toLocaleString('en-IN')}`,
  );
  const submitting = upsertOrder.isPending || retrying;
  const canSubmit =
    !draftOrderLocked &&
    userHydrated &&
    !gate.loading &&
    !gate.error &&
    (gate.step === 'invest-amount' || gate.step === 'done') &&
    Boolean(selectedFund) &&
    Boolean(selectedFund?.fundId?.trim() || selectedFund?.isin?.trim()) &&
    limits.supported &&
    amount > 0 &&
    !amountError &&
    !submitting;

  const runSubmit = useCallback(async () => {
    if (!selectedFund || !canSubmit) return;

    setSubmitError(undefined);
    const monthlyStartDate = resolveMonthlyStartDate(
      new Date(),
      limits.allowedDates,
    );
    const payload = buildInvestmentOrderPayload({
      investmentOrderId: editingOrderId || null,
      fund: selectedFund,
      amount,
      frequency,
      monthlyStartDate,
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
        is_default_goal: goal === 'freedom',
      });
      navigated.current = true;
      router.replace(
        sipInvestmentOrderRoute(
          gate.step === 'done'
            ? AppRoute.SipBankAccountSelect
            : AppRoute.SignupPanDetails,
          response.investmentOrderId,
        ),
      );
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

      // The server refused the edit because this order is past setup. Our local
      // copy of its status is stale, so drop it and hand the user back to that
      // order's own page rather than leaving them on a screen that cannot save.
      if (isOrderSetupLockedError(error) && editingOrderId) {
        void queryClient.invalidateQueries({
          queryKey: WEALTH_QUERY_KEYS.order(editingOrderId),
        });
        navigated.current = true;
        router.replace(sipLockedBackHref(editingOrderId));
        return;
      }

      setSubmitError(
        errorCopy(error, {
          api: 'wealth/investment-order',
          fallback: SAVE_FAILED_COPY,
        }),
      );
    }
  }, [
    amount,
    canSubmit,
    draft?.bankId,
    editingOrderId,
    frequency,
    gate.step,
    goal,
    limits.allowedDates,
    patchDraft,
    queryClient,
    selectedFund,
    upsertOrder,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);

  const submit = useCallback(async () => {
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
    }
  }, [guardedSubmit]);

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
    }
  }, [gate.error, guardedRefetch]);

  const fetchErrorValue = gate.error ? undefined : fundsQuery.error;
  const hasFetchError = Boolean(gate.error) || fundsQuery.isError;

  return {
    loading: !userHydrated || gate.loading || fundsQuery.isLoading,
    refreshing: retrying || (fundsQuery.isFetching && !fundsQuery.isLoading),
    fetchError: hasFetchError,
    fetchErrorTitle: gate.error ? "Couldn't continue" : "Couldn't load funds",
    fetchErrorMessage:
      gate.error ??
      errorCopy(fetchErrorValue, {
        api: 'wealth/funds',
        fallback: 'Check your connection and try again.',
      }),
    empty: !fundsQuery.isLoading && !hasFetchError && funds.length === 0,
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
    goal,
    setGoal: (value) => {
      setSubmitError(undefined);
      setGoal(value);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_GOAL_SELECTED, {
        is_default_goal: value === 'freedom',
      });
    },
    ctaLabel,
    canSubmit,
    submitting,
    submitError,
    submit,
  };
}
