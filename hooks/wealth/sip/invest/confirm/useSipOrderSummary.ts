import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import {
  formatSipAmount,
  formatSipContribution,
  formatSipDate,
  formatSipFrequency,
  projectSipGrowth,
} from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useEffect } from 'react';

const FLOW = 'wealth_sip_consent';

export interface SipOrderSummary {
  amountLabel: string;
  frequencyLabel: string;
  contributionLabel: string;
  fundName: string | null;
  firstPaymentDate: string | null;
  bankLabel: string | null;
  projection: { futureValueLabel: string; years: number };
  loading: boolean;
  error: boolean;
}

/**
 * Assembles the real investment-order details for the confirmation/success
 * cards — fund, amount, frequency, first payment date, and the funding bank.
 * No hardcoded values; the projection figure is illustrative (see sip-summary).
 */
export function useSipOrderSummary(): SipOrderSummary {
  const investmentOrderId = useInvestmentOrderFlowStore(
    (s) => s.draft?.investmentOrderId,
  );
  const userId = useUserStore((s) => s.user?.id);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId ?? '', {
    enabled: Boolean(investmentOrderId),
  });
  const accountsQuery = useGetUserBankAccountsQuery(userId);

  // Nothing else reports these. Without logging, a user confirming a SIP
  // against a blank summary card is invisible in PostHog.
  useEffect(() => {
    if (orderQuery.error) {
      logApiError(orderQuery.error, {
        api: 'wealth/investment-order/:id',
        flow: FLOW,
        screen: 'sip_otp',
        action: 'load_order_summary',
        safePayload: { investment_order_id: investmentOrderId },
      });
    }
    if (accountsQuery.error) {
      logApiError(accountsQuery.error, {
        api: 'users/:id/bank-accounts',
        flow: FLOW,
        screen: 'sip_otp',
        action: 'load_summary_bank',
        safePayload: {},
      });
    }
  }, [accountsQuery.error, investmentOrderId, orderQuery.error]);

  const order = orderQuery.data;
  const amount = order?.amount ?? null;
  const frequency = order?.frequency ?? null;

  const bank = order?.bankId
    ? accountsQuery.data?.find((a) => a.id === order.bankId)
    : undefined;
  const bankTail = bank?.accountNumber
    ? bank.accountNumber.replace(/\s+/g, '').slice(-4)
    : null;

  const projection = projectSipGrowth(amount, frequency);

  return {
    amountLabel: formatSipAmount(amount),
    frequencyLabel: formatSipFrequency(frequency),
    contributionLabel: formatSipContribution(amount, frequency),
    fundName: order?.fundName ?? null,
    firstPaymentDate: formatSipDate(
      order?.startDate ?? order?.nextInstallmentDate,
    ),
    bankLabel: bankTail ? `Ending ${bankTail}` : null,
    projection: {
      futureValueLabel: formatSipAmount(projection.futureValue),
      years: projection.years,
    },
    // Hold the skeleton until the funding bank has loaded too, otherwise the
    // card renders once without it and then jumps.
    loading: orderQuery.isLoading || accountsQuery.isLoading,
    error: orderQuery.isError,
  };
}
