import { Image } from '@/components/ui-v2/nativewind-image';

const BADGE = require('@/assets/images/wealth/investment-success-badge.png');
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
