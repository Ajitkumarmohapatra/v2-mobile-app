import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View, type ViewStyle } from 'react-native';

export type TagVariant = 'compliance' | 'flow-save' | 'flow-borrow';

const variantClasses: Record<TagVariant, string> = {
  compliance: 'border-[0.5px] border-brand-accent bg-semantic-succ-bg',
  'flow-save': 'border-[0.5px] border-flow-save-teal',
  'flow-borrow': 'border-[0.5px] border-flow-borrow-slate',
};

const variantBgStyle: Record<TagVariant, ViewStyle | undefined> = {
  compliance: undefined,
  'flow-save': { backgroundColor: 'rgba(38, 174, 149, 0.25)' },
  'flow-borrow': { backgroundColor: 'rgba(108, 77, 255, 0.25)' },
};

export interface TagProps {
  children: string;
  icon?: ReactNode;
  variant?: TagVariant;
  /** Light card surfaces (intent cards) need dark ink in dark app theme. */
  onLightSurface?: boolean;
  className?: string;
  style?: ViewStyle;
}

/** BM Design `Tags` — pill chip with optional icon slot. */
export function Tag({
  children,
  icon,
  variant = 'compliance',
  onLightSurface = false,
  className,
  style,
}: TagProps) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-0.5 rounded-pill px-space-4 py-0.5',
        variantClasses[variant],
        className,
      )}
      style={[variantBgStyle[variant], style]}
    >
      {icon ? (
        <View className="size-4 items-center justify-center">{icon}</View>
      ) : null}
      <Text
        className={cn(
          'font-helvetica text-mobile-tertiary-text leading-[10px]',
          onLightSurface ? 'text-neutrals-black' : 'text-text-primary',
        )}
      >
        {typeof children === 'string' ? (
          <Numerals>{children}</Numerals>
        ) : (
          children
        )}
      </Text>
    </View>
  );
}
