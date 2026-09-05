import { cn } from '@/lib/utils';
import { Skeleton } from 'moti/skeleton';
import { useColorScheme } from 'nativewind';
import { useCallback, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

export interface ShimmerProps {
  /** Height in px. */
  height: number;
  /** Corner radius in px. Default `8`. */
  radius?: number;
  /**
   * Share of the measured container width to cover, `0`–`1`. Default `1`.
   * Ignored when {@link ShimmerProps.width} is given.
   */
  widthRatio?: number;
  /** Exact width in px. Skips measurement entirely. */
  width?: number;
  /** Classes for the measuring wrapper — this is what sets the width to fill. */
  className?: string;
}

/**
 * Moti keys its gradient by width. Round measurements to whole pixels to keep
 * sub-pixel layout jitter from repeatedly remounting the animation.
 */
export function Shimmer({
  height,
  radius = 8,
  widthRatio = 1,
  width,
  className,
}: ShimmerProps) {
  const { colorScheme } = useColorScheme();
  const [containerWidth, setContainerWidth] = useState(0);

  const measureContainer = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setContainerWidth(next);
  }, []);

  const resolvedWidth = Math.round(width ?? containerWidth * widthRatio);

  return (
    <View
      className={cn('relative flex', className)}
      onLayout={width == null ? measureContainer : undefined}
    >
      {resolvedWidth <= 0 ? (
        // Reserve height until the container has been measured.
        <View style={{ height }} />
      ) : (
        <Skeleton
          colorMode={colorScheme === 'dark' ? 'dark' : 'light'}
          height={height}
          radius={radius}
          width={resolvedWidth}
        />
      )}
    </View>
  );
}
