import { Image } from '@/components/ui-v2/nativewind-image';
import { RemoteImage, remoteImageSource } from '@/lib/assets';

const BADGE = remoteImageSource(RemoteImage.InvestmentSuccessBadge);
const SIZE = 132;

/** Success badge (`5174:235516`). */
export function PanVerifiedBadge() {
  return (
    <Image
      accessibilityIgnoresInvertColors
      contentFit="contain"
      source={BADGE}
      style={{ height: SIZE, width: SIZE }}
    />
  );
}
