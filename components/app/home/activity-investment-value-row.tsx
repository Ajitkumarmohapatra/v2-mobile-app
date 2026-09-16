import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { rupees } from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

const GAIN_STYLE = {
  flat: {
    background: 'bg-bg-chip',
    text: 'text-text-secondary',
    icon: null,
  },
  positive: {
    background: 'bg-semantic-succ-bg',
    text: 'text-semantic-success',
    icon: ArrowUpRight,
  },
  negative: {
    background: 'bg-semantic-error-bg',
    text: 'text-semantic-error',
    icon: ArrowDownRight,
  },
} as const;

function gainTone(percentage: number): keyof typeof GAIN_STYLE {
  if (percentage === 0) return 'flat';
  if (percentage > 0) return 'positive';
  return 'negative';
}

function ValueLabel({ children }: { children: string }) {
  return (
    <Text className="font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
      {children}
    </Text>
  );
}

function GainPill({ percentage }: { percentage: number }) {
  const roundedPercentage = Number(percentage.toFixed(1));
  const style = GAIN_STYLE[gainTone(roundedPercentage)];

  return (
    <View
      className={cn(
        'flex-row items-center gap-0.5 rounded-pill px-1.5 py-0.5',
        style.background,
      )}
    >
      {style.icon ? (
        <NativeWindLucideIcon
          className={style.text}
          icon={style.icon}
          size={10}
        />
      ) : null}
      <Text className={cn('text-mobile-chip-text leading-[120%]', style.text)}>
        {`${roundedPercentage > 0 ? '+' : ''}${roundedPercentage}%`}
      </Text>
    </View>
  );
}

export function ActivityInvestmentValueRow({
  investedValue,
  currentValue,
  gainPercentage,
}: {
  investedValue: number | null;
  currentValue: number | null;
  gainPercentage: number | null;
}) {
  return (
    <View className="w-full flex-row items-center justify-between gap-2">
      <View className="min-w-0 gap-0.5">
        <ValueLabel>INVESTED</ValueLabel>
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {rupees(investedValue ?? 0)}
        </Text>
      </View>

      <NativeWindLucideIcon
        className="text-text-highlighted-text"
        icon={ArrowRight}
        size={16}
      />

      <View className="min-w-0 items-end gap-0.5">
        <ValueLabel>CURRENT VALUE</ValueLabel>
        <View className="flex-row items-center gap-2">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text"
            numberOfLines={1}
          >
            {currentValue === null ? '—' : rupees(currentValue)}
          </Text>
          {gainPercentage == null ? null : (
            <GainPill percentage={gainPercentage} />
          )}
        </View>
      </View>
    </View>
  );
}
