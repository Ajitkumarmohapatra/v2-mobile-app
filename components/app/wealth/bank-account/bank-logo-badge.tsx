import { RemoteImage, remoteImageSource } from '@/lib/assets';
import type { BankLogo } from '@/lib/wealth/bank-branding';
import { Image } from 'expo-image';
import { View } from 'react-native';

const GENERIC_BANK_LOGO = remoteImageSource(RemoteImage.BankGeneric);

/**
 * A bank's mark on a white disc. Every bank logo in the app renders through
 * this, so an unresolved bank always falls back to the same neutral mark
 * instead of another bank's.
 */
export function BankLogoBadge({
  logo,
  size = 36,
}: {
  logo: BankLogo;
  size?: number;
}) {
  const inner = Math.round(size * 0.9);

  return (
    <View
      className="shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-neutrals-white"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={logo ?? GENERIC_BANK_LOGO}
        style={{ width: inner, height: inner, borderRadius: size / 2 }}
      />
    </View>
  );
}
