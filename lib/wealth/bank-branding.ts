import { resolveBankLogoSource } from '@/lib/assets';

/**
 * A bank mark ready to render. `null` means the bank is not in the CDN
 * manifest and the caller should show its neutral placeholder rather than
 * another bank's logo.
 */
export type BankLogo = { uri: string } | null;

/** Bank mark for a linked account — IFSC first, free-text name as backup. */
export function getBankLogoSource(
  ifscCode: string | null | undefined,
  bankName?: string | null,
): BankLogo {
  return resolveBankLogoSource({ ifscCode, bankName });
}

export function formatBankAccountLabel(
  bankName: string,
  maskedAccountNumber: string,
): string {
  return [bankName, maskedAccountNumber].filter(Boolean).join(' • ');
}
