import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import {
  Pressable,
  View,
  type PressableProps,
  type ViewProps,
} from 'react-native';

export type CardVariant = 'surface' | 'elevated' | 'transparent';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
export type CardRadius = 'small-card' | 'card' | 'button' | 'pill';

const variantClasses: Record<CardVariant, string> = {
  surface: 'bg-bg-card',
  elevated: 'bg-bg-elevated',
  transparent: 'bg-transparent',
};

const paddingClasses: Record<CardPadding, string> = {
  none: '',
  sm: 'p-space-8',
  md: 'p-space-16',
  lg: 'px-space-16 py-space-24',
};

const radiusClasses: Record<CardRadius, string> = {
  'small-card': 'rounded-small-card',
  card: 'rounded-card',
  button: 'rounded-button',
  pill: 'rounded-pill',
};

export interface CardProps extends ViewProps {
  children: ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  radius?: CardRadius;
  border?: boolean;
  className?: string;
}

/** Generic card shell — use in app `_components/` to build screen-specific layouts. */
export function Card({
  children,
  variant = 'surface',
  padding = 'md',
  radius = 'small-card',
  border = false,
  className,
  ...viewProps
}: CardProps) {
  return (
    <View
      className={cn(
        'w-full',
        variantClasses[variant],
        paddingClasses[padding],
        radiusClasses[radius],
        border && 'border border-border-subtle',
        className,
      )}
      {...viewProps}
    >
      {children}
    </View>
  );
}

export interface CardPressableProps
  extends
    Omit<CardProps, 'children' | 'style'>,
    Omit<PressableProps, 'children'> {
  children: ReactNode;
  selected?: boolean;
  dimmed?: boolean;
}

/** Pressable card — selection lists, tappable rows, etc. */
export function CardPressable({
  children,
  variant = 'surface',
  padding = 'md',
  radius = 'small-card',
  border = false,
  className,
  selected = false,
  dimmed = false,
  accessibilityRole = 'button',
  ...pressableProps
}: CardPressableProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'w-full',
        variantClasses[variant],
        paddingClasses[padding],
        radiusClasses[radius],
        border && 'border border-border-subtle',
        selected && 'border-brand-secondary',
        dimmed && 'opacity-50',
        className,
      )}
      {...pressableProps}
    >
      {children}
    </Pressable>
  );
}

export default Card;
