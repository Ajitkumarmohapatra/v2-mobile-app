import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  formatSipAmount,
  formatSipContribution,
  formatSipDate,
  formatSipFrequency,
  projectSipGrowth,
} from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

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
    loading: orderQuery.isLoading,
    error: orderQuery.isError,
  };
}
