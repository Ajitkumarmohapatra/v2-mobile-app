import { TrendingUp, Zap, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

export type FlowChipVariant = 'save' | 'borrow';

const labels: Record<FlowChipVariant, string> = {
  save: 'Grow',
  borrow: 'Borrow',
};

const activeContainerClasses: Record<FlowChipVariant, string> = {
  save: 'bg-flow-save-teal',
  borrow: 'bg-flow-borrow-slate',
};

const labelColorClasses: Record<FlowChipVariant, string> = {
  save: 'text-bg-card',
  borrow: 'text-neutrals-white',
};

const chipIcons: Record<FlowChipVariant, LucideIcon> = {
  save: TrendingUp,
  borrow: Zap,
};

/** BM Design `Flow chip` — Grow / Borrow label on intent cards. */
export function FlowChip({ variant, active = true, className }: FlowChipProps) {
  const Icon = chipIcons[variant];

  return (
    <View
      className={cn(
        'flex-row items-center gap-1 rounded-2xl px-space-8 py-0.5',
        active ? activeContainerClasses[variant] : 'bg-bg-elevated',
        className,
      )}
    >
      {active ? (
        <NativeWindLucideIcon
          className="text-neutrals-white"
          fill={variant === 'borrow' ? '#FFFFFF' : 'none'}
          icon={Icon}
          size={12}
          strokeWidth={variant === 'borrow' ? 0 : 1.5}
        />
      ) : null}
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: active
            ? labelColorClasses[variant]
            : 'text-text-tertiary',
        })}
      >
        {labels[variant]}
      </Text>
    </View>
  );
}

export interface FlowChipProps {
  variant: FlowChipVariant;
  active?: boolean;
  className?: string;
}
