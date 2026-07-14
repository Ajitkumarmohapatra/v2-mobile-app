import type { BankAccountItem } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';

const SBI_LOGO = require('@/assets/images/trust/sbi.png');
const AXIS_LOGO = require('@/assets/images/trust/axis-logo.png');
const ICICI_LOGO = require('@/assets/images/trust/icici.png');
const HDFC_LOGO = require('@/assets/images/trust/icici.png');

const IFSC_BANK_NAMES: Record<string, string> = {
  SBIN: 'State Bank of India',
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  AXIS: 'Axis Bank',
};

export function getBankNameFromIfsc(ifsc: string): string {
  const prefix = ifsc.slice(0, 4).toUpperCase();
  return IFSC_BANK_NAMES[prefix] ?? 'Bank account';
}

export function getBankLogoFromIfsc(ifsc: string): number {
  const prefix = ifsc.slice(0, 4).toUpperCase();
  if (prefix === 'SBIN') return SBI_LOGO;
  if (prefix === 'UTIB' || prefix === 'AXIS') return AXIS_LOGO;
  if (prefix === 'HDFC') return HDFC_LOGO;
  return ICICI_LOGO;
}

export const MOCK_LINKED_ACCOUNTS: BankAccountItem[] = [
  {
    id: 'sbi-4567',
    holderName: 'Surbhi Roy',
    bankLabel: 'State Bank of India- 4567',
    logo: SBI_LOGO,
    verified: true,
  },
  {
    id: 'axis-1234',
    holderName: 'Surbhi Roy',
    bankLabel: 'Axis Bank - 1234',
    logo: AXIS_LOGO,
    verified: false,
  },
];

export function buildAccountsFromManualEntry(params: {
  holderName?: string;
  lastFour?: string;
  ifsc?: string;
}): BankAccountItem[] {
  const holderName = params.holderName?.trim();
  const lastFour = params.lastFour?.trim();
  const ifsc = params.ifsc?.trim().toUpperCase();

  if (!holderName || !lastFour || !ifsc) {
    return MOCK_LINKED_ACCOUNTS;
  }

  const bankName = getBankNameFromIfsc(ifsc);
  const addedAccount: BankAccountItem = {
    id: `manual-${ifsc}-${lastFour}`,
    holderName,
    bankLabel: `${bankName} - ${lastFour}`,
    logo: getBankLogoFromIfsc(ifsc),
    verified: true,
  };

  return [
    addedAccount,
    ...MOCK_LINKED_ACCOUNTS.filter((account) => account.id !== addedAccount.id),
  ];
}
