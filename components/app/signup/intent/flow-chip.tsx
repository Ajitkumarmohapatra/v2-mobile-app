import { HandCoins, TrendingUp, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';

export type FlowChipVariant = 'save' | 'borrow';

const labels: Record<FlowChipVariant, string> = {
  save: 'Grow',
  borrow: 'Borrow',
};

const chipIcons: Record<FlowChipVariant, LucideIcon> = {
  save: TrendingUp,
  borrow: HandCoins,
};

/** BM Design `Flow chip` — Grow / Borrow label on intent cards. */
export function FlowChip({ variant, active = true, className }: FlowChipProps) {
  const Icon = chipIcons[variant];

  return (
    <View
      className={cn(
        'flex-row items-center gap-1 rounded-pill px-space-8 py-space-4',
        active ? 'bg-brand-accent' : 'bg-bg-elevated',
        className,
      )}
    >
      {active ? (
        <NativeWindLucideIcon
          className="text-text-on-accent"
          icon={Icon}
          size={12}
          strokeWidth={2}
        />
      ) : null}
      <Text
        className={cn(
          'font-mulish-bold text-mobile-tertiary-text leading-[150%]',
          active ? 'text-text-on-accent' : 'text-text-tertiary',
        )}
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
