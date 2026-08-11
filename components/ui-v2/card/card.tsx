import { cn } from '@/lib/utils';
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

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
  /** Card surface classes. Always wins conflicts (last into `cn`). */
  className?: string;
  /** Inner content-box classes (padding, gap, …). */
  contentClassName?: string;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  children?: ReactNode;
}

export interface CardExtensionProps {
  /** Literal color shared by the extension background and parent Card border. */
  bgColor: string;
  className?: string;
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

const CARD_EXTENSION_MARKER = Symbol.for('blinkmoney.ui-v2.card-extension');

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

function isCardExtension(
  child: ReactNode,
): child is ReactElement<CardExtensionProps> {
  if (!isValidElement(child)) return false;

  const type = child.type;
  const canCarryMarker =
    typeof type === 'function' || (typeof type === 'object' && type !== null);

  return (
    canCarryMarker &&
    (type as unknown as Record<symbol, unknown>)[CARD_EXTENSION_MARKER] === true
  );
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

/** Lower surface rendered beneath a Card's main content. */
export function CardExtension({
  bgColor,
  className,
  children,
}: CardExtensionProps) {
  return (
    <View
      className={cn(
        'relative z-[1] -mt-6 w-full overflow-hidden rounded-b-large-card pt-6',
        className,
      )}
      style={{ backgroundColor: bgColor }}
    >
      {children}
    </View>
  );
}

(CardExtension as typeof CardExtension & Record<symbol, unknown>)[
  CARD_EXTENSION_MARKER
] = true;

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
  const childArray = Children.toArray(children);
  const extension = childArray.find(isCardExtension);
  const mainChildren = extension
    ? childArray.filter((child) => child !== extension)
    : children;
  const backgroundStyle = bg.startsWith('#') ? { backgroundColor: bg } : null;
  const containerStyle = backgroundStyle
    ? ([backgroundStyle, style] satisfies StyleProp<ViewStyle>)
    : style;
  const surfaceStyle = extension
    ? containerStyle
      ? ([
          containerStyle,
          { borderColor: extension.props.bgColor },
        ] satisfies StyleProp<ViewStyle>)
      : { borderColor: extension.props.bgColor }
    : containerStyle;
  const containerClass = cn(
    'relative flex overflow-hidden rounded-large-card',
    widthClass[width],
    heightClass[height],
    resolveBg(bg),
    (border || extension) &&
      cn('border-[1.5px] border-border', borderClassName),
    extension && 'z-[2]',
    onPress && 'active:opacity-90',
    className,
  );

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
      {mainChildren}
    </View>
  );

  const surface = onPress ? (
    <Pressable
      accessibilityRole="button"
      className={containerClass}
      onPress={onPress}
      style={surfaceStyle}
    >
      {content}
    </Pressable>
  ) : (
    <View className={containerClass} style={surfaceStyle}>
      {content}
    </View>
  );

  if (extension) {
    return (
      <View
        className={cn('relative flex', widthClass[width], heightClass[height])}
      >
        {surface}
        {extension}
      </View>
    );
  }

  return surface;
}
