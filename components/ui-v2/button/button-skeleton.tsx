import { Shimmer } from '@/components/ui-v2/skeleton';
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

export function ButtonSkeleton({
  widthStyle = 'fill',
  width,
  height = 3,
  radius = 0.75,
  className,
}: ButtonSkeletonProps) {
  const isFixed = widthStyle === 'fixed' && width != null;
  const widthClass =
    widthStyle === 'fill' ? 'w-full' : isFixed ? `w-[${width}rem]` : 'w-fit';

  return (
    <Shimmer
      className={[widthClass, className].filter(Boolean).join(' ')}
      height={height * REM}
      radius={radius * REM}
      width={isFixed ? width! * REM : undefined}
    />
  );
}
