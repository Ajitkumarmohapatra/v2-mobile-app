import { Skeleton } from 'moti/skeleton';
import { useColorScheme } from 'nativewind';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

import type { CardSizeStyle } from './card';

/** rem → px, matching the app's 16px root. */
const REM = 16;

export interface CardSkeletonProps {
  /** Mirrors `Card.width`. Default `fill`. */
  width?: CardSizeStyle;
  /** rem — required when `width="fixed"`. */
  widthRem?: number;
  /** rem — card height footprint. Default `6rem`. */
  height?: number;
  /** rem — corner radius. Default `1.5rem` (large-card token). */
  radius?: number;
  className?: string;
}

/**
 * Loading placeholder shaped like a {@link Card}. Uses `moti/skeleton` for the
 * shimmer; the width behaviour comes from NativeWind classes on the wrapper.
 */
export function CardSkeleton({
  width = 'fill',
  widthRem,
  height = 6,
  radius = 1.5,
  className,
}: CardSkeletonProps) {
  const { colorScheme } = useColorScheme();

  const isFixed = width === 'fixed' && widthRem != null;
  const widthClass =
    width === 'fill' ? 'w-full' : isFixed ? `w-[${widthRem}rem]` : 'w-fit';

  return (
    <View className={cn('relative flex', widthClass, className)}>
      <Skeleton
        colorMode={colorScheme === 'dark' ? 'dark' : 'light'}
        height={height * REM}
        radius={radius * REM}
        width={isFixed ? widthRem! * REM : '100%'}
      />
    </View>
  );
}
