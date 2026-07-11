import { Skeleton } from 'moti/skeleton';
import { useColorScheme } from 'nativewind';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

import type { ButtonSizeStyle } from './button';

/** rem → px, matching the app's 16px root. */
const REM = 16;

export interface ButtonSkeletonProps {
  /** Mirrors `Button.widthStyle`. Default `fill`. */
  widthStyle?: ButtonSizeStyle;
  /** rem — required when `widthStyle="fixed"`. */
  width?: number;
  /** rem — button height footprint. Default `3rem` (matches `md` button). */
  height?: number;
  /** rem — corner radius. Default `0.75rem` (button radius token). */
  radius?: number;
  className?: string;
}

/**
 * Loading placeholder shaped like a {@link Button}. Uses `moti/skeleton` for the
 * shimmer; structure/width come from NativeWind classes on the wrapping `View`.
 */
export function ButtonSkeleton({
  widthStyle = 'fill',
  width,
  height = 3,
  radius = 0.75,
  className,
}: ButtonSkeletonProps) {
  const { colorScheme } = useColorScheme();

  const isFixed = widthStyle === 'fixed' && width != null;
  const widthClass =
    widthStyle === 'fill' ? 'w-full' : isFixed ? `w-[${width}rem]` : 'w-fit';

  return (
    <View className={cn('relative flex', widthClass, className)}>
      <Skeleton
        colorMode={colorScheme === 'dark' ? 'dark' : 'light'}
        height={height * REM}
        radius={radius * REM}
        width={isFixed ? width! * REM : '100%'}
      />
    </View>
  );
}
