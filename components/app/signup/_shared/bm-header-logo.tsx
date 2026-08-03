import { Image } from 'expo-image';
import { View } from 'react-native';

import { useWordmarkSource } from '@/lib/assets';
import { cn } from '@/lib/utils';

const MARK = require('@/assets/images/bm-logo-mark.png');

export type BmHeaderLogoSize = 'wordmark' | 'mark';
export type BmHeaderLogoLayout = 'default' | 'hero';

const dimensions: Record<BmHeaderLogoSize, { width: number; height: number }> =
  {
    wordmark: { width: 207, height: 40 },
    mark: { width: 40, height: 40 },
  };

const heroDimensions = {
  mark: { width: 74, height: 74 },
  wordmark: { width: 104, height: 50 },
  container: { width: 191 },
};

/** BlinkMoney wordmark or compact mark. */
export function BmHeaderLogo({
  size = 'wordmark',
  layout = 'default',
  className,
}: {
  size?: BmHeaderLogoSize;
  layout?: BmHeaderLogoLayout;
  className?: string;
}) {
  const wordmark = useWordmarkSource();
  const sources: Record<BmHeaderLogoSize, number> = {
    wordmark,
    mark: MARK,
  };

  if (layout === 'hero') {
    const { width: containerWidth } = heroDimensions.container;
    const { width: markWidth, height: markHeight } = heroDimensions.mark;
    const { width: wordmarkWidth, height: wordmarkHeight } =
      heroDimensions.wordmark;

    return (
      <View
        className={cn('flex-row items-center justify-between', className)}
        style={{ width: containerWidth }}
      >
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="BlinkMoney"
          contentFit="contain"
          source={sources.mark}
          style={{ width: markWidth, height: markHeight }}
        />
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={sources.wordmark}
          style={{ width: wordmarkWidth, height: wordmarkHeight }}
        />
      </View>
    );
  }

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
