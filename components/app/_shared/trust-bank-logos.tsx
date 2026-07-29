import { BankLogoCode, bankLogoSource } from '@/lib/assets';
import { Image } from 'expo-image';

/**
 * The partner-bank marks used in trust rows. They render from the CDN like
 * every other bank logo — see lib/assets/bank-logos.
 */
function TrustLogo({ code, size }: { code: BankLogoCode; size: number }) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      className="rounded-full border border-border bg-neutrals-white"
      contentFit="contain"
      source={bankLogoSource(code)}
      style={{ width: size, height: size }}
    />
  );
}

export function IciciTrustLogo({ size = 20 }: { size?: number }) {
  return <TrustLogo code={BankLogoCode.Icici} size={size} />;
}

export function SbiTrustLogo({ size = 20 }: { size?: number }) {
  return <TrustLogo code={BankLogoCode.Sbi} size={size} />;
}

export function AxisTrustLogo({ size = 20 }: { size?: number }) {
  return <TrustLogo code={BankLogoCode.Axis} size={size} />;
}
