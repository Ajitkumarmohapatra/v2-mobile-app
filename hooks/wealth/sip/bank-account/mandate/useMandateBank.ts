import { useGetUserBankAccountsQuery } from '@/api/queries/user/useUsersQueries';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import type { BankAccountItem } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { getBankLogoSource, type BankLogo } from '@/lib/wealth/bank-branding';
import { useUserStore } from '@/store/user';

/** The account AutoPay will debit, as the mandate screens render it. */
export interface MandateBankSummary extends BankAccountItem {
  holderName: string;
  /** Bank name with the account's last four, e.g. `State Bank of India - 4567`. */
  accountLabel: string;
  logo: BankLogo;
}

/** The order's exact linked bank, shared by mandate and payment displays. */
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
    id: account.id,
    bankName: account.bankName,
    bankAcc: account.accountNumber,
    verified: Boolean(account.isVerified),
    holderName: account.accountHolderName,
    accountLabel: [account.bankName, tail].filter(Boolean).join(' - '),
    logo: getBankLogoSource(account.ifscCode, account.bankName),
  };
}
