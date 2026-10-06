import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useFundsQuery,
  useInvestmentOrderQuery,
  useInvestmentOrderTransactionsQuery,
  useMandateStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { getSipOrderOutcome } from '@/api/services/wealth/sip-status-policy';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { getBankLogoSource, type BankLogo } from '@/lib/wealth/bank-branding';
import { resolveFirstOrderMilestones } from '@/lib/wealth/first-order-milestones';
import { findFundByIsin } from '@/lib/wealth/fund-display-name';
import {
  annualReturnDisclosure,
  resolveFundAnnualReturn,
} from '@/lib/wealth/fund-returns';
import {
  formatWealthDate,
  formatWealthDateTime,
  formatWealthInstantDate,
  formatWealthInstantDateTime,
  resolveNextPaymentDate,
} from '@/lib/wealth/next-payment-date';
import {
  formatSipAmount,
  formatSipContribution,
  formatSipFrequency,
  projectInvestmentGrowth,
} from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user';
import { useEffect } from 'react';

const FLOW = 'wealth_sip_consent';

export interface SipOrderSummary {
  amountLabel: string;
  frequencyLabel: string;
  contributionLabel: string;
  fundName: string | null;
  fundAlias: string | null;
  fundCategory: string | null;
  frequencyChipLabel: string | null;
  isSip: boolean;
  goalLabel: string | null;
  firstPaymentDate: string | null;
  activatedAtLabel: string | null;
  firstInvestmentDateLabel: string | null;
  isFirstInvestmentDone: boolean;
  unitAllocationDate: string | null;
  hasUnitsAllotted: boolean;
  bankLabel: string | null;
  bankLogo: BankLogo;
  mandateConfirmedLabel: string | null;
  projection: {
    futureValueLabel: string;
    years: number;
    annualReturnPercent: number;
    disclosure: string;
  };
  retry: () => Promise<void>;
  loading: boolean;
  error: boolean;
}

export function useSipOrderSummary(investmentOrderId: string): SipOrderSummary {
  const userId = useUserStore((s) => s.user?.id);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });
  const order = orderQuery.data;
  const isSip = order?.systematic !== false;
  const accountsQuery = useGetUserBankAccountsQuery(userId);
  const mandateQuery = useMandateStatusQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId) && Boolean(order) && isSip,
  });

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

  const orderUnavailable = isQueryUnavailable(orderQuery);
  const accountsUnavailable = isQueryUnavailable(accountsQuery);
  const amount = order?.amount ?? null;
  const frequency = order?.frequency ?? null;

  const bank = order?.bankId
    ? accountsQuery.data?.find((a) => a.id === order.bankId)
    : undefined;
  const bankTail = bank?.accountNumber
    ? bank.accountNumber.replace(/\s+/g, '').slice(-4)
    : null;

  const nextPaymentDate = resolveNextPaymentDate(order);
  const shouldLoadFirstPurchase =
    Boolean(investmentOrderId) &&
    getSipOrderOutcome(order?.status) === 'succeeded';

  const firstPurchaseQuery = useInvestmentOrderTransactionsQuery(
    investmentOrderId,
    { enabled: shouldLoadFirstPurchase, limit: 1 },
  );
  const firstOrderMilestones = resolveFirstOrderMilestones(
    order,
    firstPurchaseQuery.data?.data[0],
  );

  const fundDetailsQuery = useFundInDepth(order?.isin);

  const fundId = order?.fundId?.trim() || null;
  const fundsQuery = useFundsQuery({
    enabled: Boolean(order?.isin) || Boolean(fundId),
  });
  const aliasFund =
    findFundByIsin(fundsQuery.data, order?.isin) ??
    (fundId
      ? fundsQuery.data?.find((fund) => fund.fundId?.trim() === fundId)
      : undefined);
  const fundAlias = aliasFund?.alias?.trim() || null;
  const annualReturn = resolveFundAnnualReturn(fundDetailsQuery.data);
  let projectionMode: 'daily' | 'monthly' | 'lumpsum' = 'lumpsum';
  if (isSip) projectionMode = frequency === 'monthly' ? 'monthly' : 'daily';
  const projection = projectInvestmentGrowth(
    amount,
    projectionMode,
    annualReturn.rate,
  );

  const retry = async () => {
    const queries = isSip
      ? [orderQuery, accountsQuery, mandateQuery]
      : [orderQuery, accountsQuery];
    await refetchUnavailableQueries(queries);
  };

  return {
    amountLabel: formatSipAmount(amount),
    frequencyLabel: formatSipFrequency(frequency),
    contributionLabel: formatSipContribution(amount, frequency, isSip),
    fundName: order?.fundName ?? null,
    fundAlias,
    fundCategory: fundDetailsQuery.data?.summary.category?.trim() || null,
    isSip,
    frequencyChipLabel:
      isSip && frequency
        ? `${formatSipFrequency(frequency).toUpperCase()} • SIP`
        : null,
    goalLabel: order?.goal?.trim() || null,
    firstPaymentDate: formatWealthDate(nextPaymentDate),
    activatedAtLabel:
      formatWealthInstantDateTime(firstOrderMilestones.activatedAt) ??
      formatWealthDate(firstOrderMilestones.activatedAt),
    firstInvestmentDateLabel: formatWealthInstantDate(
      firstOrderMilestones.firstInvestmentAt,
    ),
    isFirstInvestmentDone: firstOrderMilestones.isFirstInvestmentDone,
    unitAllocationDate: formatWealthInstantDate(
      firstOrderMilestones.unitAllocationAt,
    ),
    hasUnitsAllotted: firstOrderMilestones.hasUnitsAllotted,
    bankLabel: bankTail ? `•••• ${bankTail}` : null,
    bankLogo: bank ? getBankLogoSource(bank.ifscCode, bank.bankName) : null,
    mandateConfirmedLabel:
      formatWealthDateTime(mandateQuery.data?.createdAt) ??
      formatWealthDate(mandateQuery.data?.createdAt),
    projection: {
      futureValueLabel: formatSipAmount(projection.futureValue),
      years: projection.years,
      annualReturnPercent: annualReturn.percent,
      disclosure: annualReturnDisclosure(annualReturn),
    },
    loading:
      (orderQuery.data === undefined && orderQuery.isLoading) ||
      (accountsQuery.data === undefined && accountsQuery.isLoading),
    error:
      orderUnavailable ||
      accountsUnavailable ||
      (orderQuery.isSuccess && order === undefined),
    retry,
  };
}
