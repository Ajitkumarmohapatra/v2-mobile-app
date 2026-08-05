import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/* Types                                                                       */
/* -------------------------------------------------------------------------- */

export type CardSizeStyle = 'fill' | 'fit' | 'fixed';
export type CardJustify = 'center' | 'start' | 'end';
export type CardAlign = 'center' | 'start' | 'end';
export type CardOrientation = 'horizontal' | 'vertical';
export type CardPadding = 'none' | 'card';

export interface CardProps {
  /** Default `fill`. `fixed` emits no size class — set width via `className`. */
  width?: CardSizeStyle;
  /** Default `fit`. `fixed` emits no size class — set height via `className`. */
  height?: CardSizeStyle;
  /** Default `false`. */
  border?: boolean;
  /** Overrides the default border style. Only applied when `border` is true. */
  borderClassName?: string;
  /**
   * Background. `'none'` (default) → transparent · `#hex` → inline color ·
   * bg tokens accept both shorthand and generated class aliases:
   * `card` / `bg-card` → `bg-bg-card`.
   */
  bg?: string;
  /** Content main/cross-axis alignment. Default `start`. */
  justify?: CardJustify;
  align?: CardAlign;
  /** Content box flex direction. Default `vertical`. */
  orientation?: CardOrientation;
  /** Semantic content inset. Default `none` preserves explicitly padded cards. */
  padding?: CardPadding;
  /** Outer container classes. Always wins conflicts (last into `cn`). */
  className?: string;
  /** Inner content-box classes (padding, gap, …). */
  contentClassName?: string;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  children?: ReactNode;
}

/* -------------------------------------------------------------------------- */
/* Static class maps                                                           */
/* -------------------------------------------------------------------------- */

const widthClass: Record<CardSizeStyle, string> = {
  fill: 'w-full',
  fit: 'w-fit',
  fixed: '',
};

const heightClass: Record<CardSizeStyle, string> = {
  fill: 'h-full',
  fit: 'h-fit',
  fixed: '',
};

const justifyClass: Record<CardJustify, string> = {
  center: 'justify-center',
  start: 'justify-start',
  end: 'justify-end',
};

const alignClass: Record<CardAlign, string> = {
  center: 'items-center',
  start: 'items-start',
  end: 'items-end',
};

const orientationClass: Record<CardOrientation, string> = {
  horizontal: 'flex-row',
  vertical: 'flex-col',
};

const paddingClass: Record<CardPadding, string> = {
  none: '',
  card: 'p-card',
};

const bgTokenClass: Record<string, string> = {
  card: 'bg-bg-card',
  chip: 'bg-bg-chip',
  elevated: 'bg-bg-elevated',
  'icon-bg': 'bg-bg-icon-bg',
  'input-field': 'bg-bg-input-field',
  nav: 'bg-bg-nav',
  page: 'bg-bg-page',
  'surface-alt': 'bg-bg-surface-alt',
};

/** Resolves the `bg` prop into a NativeWind background class. */
function resolveBg(bg: string): string {
  if (bg === 'none') return '';
  if (bg.startsWith('#')) return '';
  if (bg.startsWith('bg-bg-')) return bg;
  if (bg.startsWith('bg-')) {
    const bgToken = bg.slice(3);
    return bgTokenClass[bgToken] ?? bg;
  }
  if (bgTokenClass[bg]) return bgTokenClass[bg];
  return `bg-${bg}`;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function Card({
  width = 'fill',
  height = 'fit',
  border = false,
  borderClassName,
  bg = 'none',
  justify = 'start',
  align = 'start',
  orientation = 'vertical',
  padding = 'none',
  className,
  contentClassName,
  style,
  onPress,
  children,
}: CardProps) {
  const backgroundStyle = bg.startsWith('#') ? { backgroundColor: bg } : null;
  const containerStyle = backgroundStyle
    ? ([backgroundStyle, style] satisfies StyleProp<ViewStyle>)
    : style;
  const containerClass = cn(
    'relative flex overflow-hidden rounded-large-card',
    widthClass[width],
    heightClass[height],
    resolveBg(bg),
    border && cn('border border-border', borderClassName),
    onPress && 'active:opacity-90',
    className,
  );

  // Fill the content box only along axes the card fills, so justify/align have
  // room to work; a `fit` axis stays sized to its children.
  const content = (
    <View
      className={cn(
        'relative flex min-w-0',
        orientationClass[orientation],
        paddingClass[padding],
        justifyClass[justify],
        alignClass[align],
        width === 'fill' && 'w-full',
        height === 'fill' && 'h-full',
        contentClassName,
      )}
    >
      {children}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        className={containerClass}
        onPress={onPress}
        style={containerStyle}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View className={containerClass} style={containerStyle}>
      {content}
    </View>
  );
}
