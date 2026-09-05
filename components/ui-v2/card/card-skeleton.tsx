import { Shimmer } from '@/components/ui-v2/skeleton';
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

export function CardSkeleton({
  width = 'fill',
  widthRem,
  height = 6,
  radius = 1.5,
  className,
}: CardSkeletonProps) {
  const isFixed = width === 'fixed' && widthRem != null;
  const widthClass =
    width === 'fill' ? 'w-full' : isFixed ? `w-[${widthRem}rem]` : 'w-fit';

  return (
    <Shimmer
      className={[widthClass, className].filter(Boolean).join(' ')}
      height={height * REM}
      radius={radius * REM}
      width={isFixed ? widthRem! * REM : undefined}
    />
  );
}
