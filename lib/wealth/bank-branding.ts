/**
 * Bank branding resolved from the account's real IFSC.
 *
 * Neither `BankAccountResponseDto` nor `GET /users/ifsc/details` returns a logo
 * (see api/mocks/README.md → Backend TODO), so the app maps the IFSC bank code
 * to a bundled asset. The generic icon is used for anything unmapped — showing
 * the wrong bank's brand is worse than showing none.
 */
import type { ImageSourcePropType } from 'react-native';

const GENERIC_BANK_LOGO = require('@/assets/images/bank/bank-green.png');
const SBI_LOGO = require('@/assets/images/trust/sbi.png');
const AXIS_LOGO = require('@/assets/images/trust/axis-logo.png');
const ICICI_LOGO = require('@/assets/images/trust/icici.png');

/** IFSC bank code (first 4 chars) → bundled logo. */
const IFSC_BANK_LOGOS: Record<string, ImageSourcePropType> = {
  SBIN: SBI_LOGO,
  UTIB: AXIS_LOGO,
  ICIC: ICICI_LOGO,
};

export function getBankLogoSource(
  ifscCode: string | null | undefined,
): ImageSourcePropType {
  const code = ifscCode?.trim().slice(0, 4).toUpperCase();
  if (!code) return GENERIC_BANK_LOGO;
  return IFSC_BANK_LOGOS[code] ?? GENERIC_BANK_LOGO;
}

/** `HDFC Bank • ••••1234` style label for an account row. */
export function formatBankAccountLabel(
  bankName: string,
  maskedAccountNumber: string,
): string {
  return [bankName, maskedAccountNumber].filter(Boolean).join(' • ');
}
