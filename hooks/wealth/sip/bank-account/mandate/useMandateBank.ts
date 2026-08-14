import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import { getBankLogoSource, type BankLogo } from '@/lib/wealth/bank-branding';
import { useUserStore } from '@/store/user';

/** The account AutoPay will debit, as the mandate screens render it. */
export interface MandateBankSummary {
  holderName: string;
  /** Bank name with the account's last four, e.g. `State Bank of India - 4567`. */
  accountLabel: string;
  logo: BankLogo;
}

/**
 * Which account this order's AutoPay is tied to.
 *
 * Deliberately additive and deliberately silent. Both reads are the same query
 * keys the screens around this one already hold — the order is read by
 * `useMandateSession` and the account list by the bank-selection step directly
 * before — so this is a cache read in the ordinary case and never a second
 * request in flight.
 *
 * It returns `undefined` for every unhappy answer rather than a state: whether
 * we can name the bank has no bearing on whether a mandate can be authorised,
 * and a screen that blocked AutoPay on this read would strand users whose only
 * problem was a slow account list. The `Debited from` block simply does not
 * render.
 */
export function useMandateBank(
  investmentOrderId: string,
): MandateBankSummary | undefined {
  const userId = useUserStore((s) => s.user?.id);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });
  const accountsQuery = useGetUserBankAccountsQuery(userId);

  const bankId = orderQuery.data?.bankId;
  const account = bankId
    ? accountsQuery.data?.find((candidate) => candidate.id === bankId)
    : undefined;
  if (!account) return undefined;

  const tail = account.accountNumber?.replace(/\s+/g, '').slice(-4);

  return {
    holderName: account.accountHolderName,
    accountLabel: [account.bankName, tail].filter(Boolean).join(' - '),
    logo: getBankLogoSource(account.ifscCode, account.bankName),
  };
}
