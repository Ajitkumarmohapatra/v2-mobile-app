import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { getBankLogoSource, type BankLogo } from '@/lib/wealth/bank-branding';
import {
  annualReturnDisclosure,
  resolveFundAnnualReturn,
} from '@/lib/wealth/fund-returns';
import {
  formatWealthDate,
  resolveNextPaymentDate,
} from '@/lib/wealth/next-payment-date';
import {
  formatSipAmount,
  formatSipContribution,
  formatSipFrequency,
  projectSipGrowth,
  resolveUnitAllocationDate,
} from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user';
import { useCallback, useEffect } from 'react';

const FLOW = 'wealth_sip_consent';

export interface SipOrderSummary {
  amountLabel: string;
  frequencyLabel: string;
  contributionLabel: string;
  fundName: string | null;
  /** Emoji + name of the picked goal; null when this order has none saved. */
  goalLabel: string | null;
  /** core-server's next payment date for this order. Null when it sends none. */
  firstPaymentDate: string | null;
  /** Backend payment date + 3 working days — when the units actually land. */
  unitAllocationDate: string | null;
  bankLabel: string | null;
  /** Funding bank's mark, or null when the bank is not in the CDN manifest. */
  bankLogo: BankLogo;
  projection: {
    futureValueLabel: string;
    years: number;
    /** The rate the figure was computed at — never a different one on screen. */
    annualReturnPercent: number;
    /** One line naming that rate and where it came from. */
    disclosure: string;
  };
  /** Re-read the order and the funding bank after a failure. */
  retry: () => Promise<void>;
  loading: boolean;
  error: boolean;
}

/**
 * Assembles the real investment-order details for the confirmation/success
 * cards — fund, amount, frequency, first payment date, and the funding bank.
 * No hardcoded values; the projection figure is illustrative (see sip-summary).
 */
export function useSipOrderSummary(investmentOrderId: string): SipOrderSummary {
  const userId = useUserStore((s) => s.user?.id);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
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

  /**
   * The date this SIP will actually be debited on, as core-server reports it.
   *
   * Read straight off the order — never derived. This screen used to roll a
   * daily SIP forward to "tomorrow" from the *device* clock, so a phone with a
   * skewed date, or one sitting the wrong side of the provider's cut-off,
   * promised the user a debit date the backend had not scheduled. It also read
   * `startDate` ahead of `nextInstallmentDate`, which meant a live order showed
   * the day it was set up rather than the day it next takes money.
   */
  const nextPaymentDate = resolveNextPaymentDate(order);

  // Same rate the amount screen illustrated with, resolved from the same fact
  // sheet — otherwise the SIP the user confirms projects differently from the
  // one they just set up. A fund with no sheet falls back to the house rate.
  const fundDetailsQuery = useFundInDepth(order?.isin);
  const annualReturn = resolveFundAnnualReturn(fundDetailsQuery.data);
  const projection = projectSipGrowth(amount, frequency, annualReturn.rate);

  const retry = useCallback(async () => {
    await refetchUnavailableQueries([orderQuery, accountsQuery]);
    // Both refetch functions are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    amountLabel: formatSipAmount(amount),
    frequencyLabel: formatSipFrequency(frequency),
    contributionLabel: formatSipContribution(amount, frequency),
    fundName: order?.fundName ?? null,
    // Stored free text: it is already the chip's label, so it renders as-is.
    goalLabel: order?.goal?.trim() || null,
    firstPaymentDate: formatWealthDate(nextPaymentDate),
    unitAllocationDate: formatWealthDate(
      resolveUnitAllocationDate(nextPaymentDate),
    ),
    bankLabel: bankTail ? `•••• ${bankTail}` : null,
    bankLogo: bank ? getBankLogoSource(bank.ifscCode, bank.bankName) : null,
    projection: {
      futureValueLabel: formatSipAmount(projection.futureValue),
      years: projection.years,
      annualReturnPercent: annualReturn.percent,
      disclosure: annualReturnDisclosure(annualReturn),
    },
    // Hold the skeleton until the funding bank has loaded too, otherwise the
    // card renders once without it and then jumps.
    loading:
      (orderQuery.data === undefined && orderQuery.isLoading) ||
      (accountsQuery.data === undefined && accountsQuery.isLoading),
    // Settled with no order counts as a failure: every figure below would
    // otherwise render as ₹0, which on a confirmation screen reads as fact.
    error:
      orderUnavailable ||
      accountsUnavailable ||
      (orderQuery.isSuccess && order === undefined),
    retry,
  };
}
