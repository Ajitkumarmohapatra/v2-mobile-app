import { cn } from '@/lib/cn';
import { Image } from 'expo-image';
import { View } from 'react-native';

const WORDMARK = require('@/assets/images/bm-logo-wordmark.png');
const MARK = require('@/assets/images/bm-logo-mark.png');

export type BmHeaderLogoSize = 'wordmark' | 'mark';

const dimensions: Record<BmHeaderLogoSize, { width: number; height: number }> = {
  wordmark: { width: 207, height: 40 },
  mark: { width: 40, height: 40 },
};

const sources: Record<BmHeaderLogoSize, number> = {
  wordmark: WORDMARK,
  mark: MARK,
};

/** BM Design `logo 1` — BlinkMoney wordmark or compact mark. */
export function BmHeaderLogo({
  size = 'wordmark',
  className,
}: {
  size?: BmHeaderLogoSize;
  className?: string;
}) {
  const { width, height } = dimensions[size];

  return (
    <View className={cn(className)} style={{ width, height }}>
      <Image
        accessibilityIgnoresInvertColors
        accessibilityLabel="BlinkMoney"
        contentFit="contain"
        source={sources[size]}
        style={{ width, height }}
      />
    </View>
  );
}
