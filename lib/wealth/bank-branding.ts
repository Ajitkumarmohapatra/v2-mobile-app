import type { FC } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { SvgProps } from 'react-native-svg';

import AxisLogo from '@/assets/images/trust/axis-logo.svg';
import IciciLogo from '@/assets/images/trust/icici.svg';
import SbiLogo from '@/assets/images/trust/sbi.svg';

export type BankLogo =
  | { kind: 'image'; source: ImageSourcePropType }
  | { kind: 'svg'; Component: FC<SvgProps> };

const GENERIC_BANK_LOGO: BankLogo = {
  kind: 'image',
  source: require('@/assets/images/bank/bank-green.webp'),
};

const IFSC_BANK_LOGOS: Record<string, BankLogo> = {
  SBIN: { kind: 'svg', Component: SbiLogo },
  UTIB: { kind: 'svg', Component: AxisLogo },
  ICIC: { kind: 'svg', Component: IciciLogo },
};

export function getBankLogoSource(
  ifscCode: string | null | undefined,
): BankLogo {
  const code = ifscCode?.trim().slice(0, 4).toUpperCase();
  if (!code) return GENERIC_BANK_LOGO;
  return IFSC_BANK_LOGOS[code] ?? GENERIC_BANK_LOGO;
}

export function formatBankAccountLabel(
  bankName: string,
  maskedAccountNumber: string,
): string {
  return [bankName, maskedAccountNumber].filter(Boolean).join(' • ');
}
