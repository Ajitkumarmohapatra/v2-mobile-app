import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export type RiskLevel = 'low' | 'moderate' | 'high';

const LEVEL_CONFIG: Record<
  RiskLevel,
  { label: string; filledBars: number; activeColorClass: string }
> = {
  low: {
    label: 'Low Risk',
    filledBars: 9,
    activeColorClass: 'bg-semantic-success',
  },
  moderate: {
    label: 'Moderate Risk',
    filledBars: 14,
    activeColorClass: 'bg-semantic-warning',
  },
  high: {
    label: 'High Risk',
    filledBars: 19,
    activeColorClass: 'bg-semantic-error',
  },
};

export interface RiskBadgeProps {
  level: RiskLevel;
  className?: string;
}

/** BM Design `Risk` — compact risk pill on basket cards. */
export function RiskBadge({ level, className }: RiskBadgeProps) {
  const config = LEVEL_CONFIG[level];

  return (
    <View
      className={cn('rounded-pill bg-bg-chip px-space-8 py-0.5', className)}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-primary',
        })}
      >
        {config.label}
      </Text>
    </View>
  );
}

export interface RiskMeterProps {
  level?: RiskLevel;
  className?: string;
}

function RiskBar({
  active,
  colorClass,
  emphasized,
}: {
  active: boolean;
  colorClass: string;
  emphasized?: boolean;
}) {
  return (
    <View
      className={cn(
        'w-2 rounded-pill',
        emphasized ? 'h-10' : 'h-8',
        active ? colorClass : 'bg-neutrals-grey',
      )}
    />
  );
}

/** BM Design `Risk meter` — 27-bar risk spectrum with active marker. */
export function RiskMeter({ level = 'moderate', className }: RiskMeterProps) {
  const config = LEVEL_CONFIG[level];
  const activeIndex = config.filledBars - 1;

  const barColors = [
    ...Array(9).fill('bg-brand-accent'),
    ...Array(9).fill('bg-semantic-warning'),
    ...Array(9).fill('bg-semantic-error'),
  ] as const;

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <View className="flex-row gap-1">
        {barColors.map((colorClass, index) => (
          <RiskBar
            key={index}
            active={index <= activeIndex}
            colorClass={colorClass}
            emphasized={index === activeIndex}
          />
        ))}
      </View>
      <View className="flex-row justify-between">
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-primary',
          })}
        >
          Low Risk
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-primary',
          })}
        >
          High Risk
        </Text>
      </View>
    </View>
  );
}
