import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { router } from 'expo-router';

import { logEvent } from '@/analytics/analytics';
import {
  useFundsQuery,
  useUpsertInvestmentOrderMutation,
} from '@/api/queries/wealth/useWealthQueries';
import type { FundDetailsResponse } from '@/api/types/wealth';
import { logApiError } from '@/lib/observability';
import { ROUTES } from '@/lib/routes';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import {
  buildInvestmentOrderPayload,
  getAmountError,
  getAmountLimits,
  resolveMonthlyStartDate,
  resolveSelectedFund,
  type SipFrequency,
} from './sip-create.helpers';

const FLOW = 'sip_create';
const EMPTY_FUNDS: FundDetailsResponse[] = [];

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
  empty: boolean;
  refetch: () => void;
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
export function useCreateSip(): UseCreateSip {
  const fundsQuery = useFundsQuery();
  const upsertOrder = useUpsertInvestmentOrderMutation();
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
  const amountTouched = useRef(Boolean(draft?.amount));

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
    [draft?.bankId, draft?.fundId, draft?.investmentOrderId, funds, patchDraft],
  );

  const amountError = selectedFund ? getAmountError(amount, limits) : undefined;
  const ctaLabel = FREQUENCY_CTA[frequency](
    `₹${amount.toLocaleString('en-IN')}`,
  );
  const submitting = upsertOrder.isPending;
  const canSubmit =
    Boolean(selectedFund) &&
    limits.supported &&
    amount > 0 &&
    !amountError &&
    !submitting;

  const submit = useCallback(async () => {
    if (!selectedFund || !canSubmit) return;

    setSubmitError(undefined);
    const monthlyStartDate = resolveMonthlyStartDate(
      new Date(),
      limits.allowedDates,
    );
    const payload = buildInvestmentOrderPayload({
      investmentOrderId: draft?.investmentOrderId ?? null,
      fund: selectedFund,
      amount,
      frequency,
      monthlyStartDate,
    });

    try {
      const response = await upsertOrder.mutateAsync(payload);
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

      logEvent('SIP_CREATE_CONTINUED', {
        frequency,
        amount,
        fund_id: payload.fundId,
        investment_order_id: response.investmentOrderId,
        goal,
      });
      router.push(ROUTES.panDetails);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'create',
        action: draft?.investmentOrderId ? 'update_order' : 'create_order',
        safePayload: {
          amount,
          frequency,
          fund_id: payload.fundId,
          is_update: Boolean(draft?.investmentOrderId),
        },
      });
      setSubmitError(
        "Couldn't save your investment details. Tap Continue to retry.",
      );
    }
  }, [
    amount,
    canSubmit,
    draft?.bankId,
    draft?.investmentOrderId,
    frequency,
    goal,
    limits.allowedDates,
    patchDraft,
    selectedFund,
    upsertOrder,
  ]);

  return {
    loading: fundsQuery.isLoading,
    refreshing: fundsQuery.isFetching && !fundsQuery.isLoading,
    fetchError: fundsQuery.isError,
    empty: !fundsQuery.isLoading && !fundsQuery.isError && funds.length === 0,
    refetch: () => {
      void fundsQuery.refetch();
    },
    funds,
    fundOptions,
    selectedFund,
    selectedFundId,
    selectFund,
    selectedFundMinimum: limits.min,
    frequency,
    setFrequency: (value) => {
      setSubmitError(undefined);
      setFrequency(value);
    },
    amount,
    setAmount: setAmountTouched,
    amountExpanded,
    setAmountExpanded,
    amountError,
    goal,
    setGoal,
    ctaLabel,
    canSubmit,
    submitting,
    submitError,
    submit,
  };
}
