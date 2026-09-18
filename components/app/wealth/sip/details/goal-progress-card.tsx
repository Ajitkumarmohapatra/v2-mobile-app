import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { parseIsoDate } from '@/lib/utils/iso-date';
import {
  formatMonthsAhead,
  goalDisplayName,
  monthsToTarget,
} from '@/lib/wealth/goal-progress';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface GoalProgressCardProps {
  goal: string;
  targetAmount: number;
  /** `YYYY-MM-DD` the user wants to reach the target by. */
  targetDate?: string | null;
  currentValue: number | null;
  /** Rupees a month this order contributes; 0 when nothing is collecting. */
  monthlyContribution: number;
  onEditGoal?: () => void;
}

export function GoalProgressCard({
  goal,
  targetAmount,
  targetDate,
  currentValue,
  monthlyContribution,
  onEditGoal,
}: GoalProgressCardProps) {
  const target = targetDate ? parseIsoDate(targetDate.slice(0, 10)) : null;
  const value = Math.max(0, currentValue ?? 0);
  const percent = Math.min(100, Math.floor((value / targetAmount) * 100));
  const remaining = Math.max(0, targetAmount - value);
  const months = monthsToTarget(value, monthlyContribution, targetAmount);

  const footer =
    remaining === 0
      ? 'Goal reached'
      : months == null
        ? `${formatSipAmount(remaining)} to go`
        : `${formatSipAmount(remaining)} to go · about ${formatMonthsAhead(months)} at this pace`;

  return (
    <Card
      bg="card"
      border
      borderClassName="border-[0.5px] border-border-subtle"
      className="rounded-xl"
      contentClassName="gap-4 p-4"
    >
      <View className="w-full flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text
            className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
            numberOfLines={1}
          >
            {goalDisplayName(goal)}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Target {formatSipAmount(targetAmount)}
            {target ? ` · by ${formatMonthsAhead(0, target)}` : ''}
          </Text>
        </View>
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-brand-secondary">
          {percent}%
        </Text>
      </View>

      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        className="h-1.5 w-full overflow-hidden rounded-pill bg-bg-elevated"
      >
        <View
          className="h-full min-w-[6px] rounded-pill bg-brand-accent"
          style={{ width: `${percent}%` }}
        />
      </View>

      <View className="w-full flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          {footer}
        </Text>
        {onEditGoal ? (
          <Pressable
            accessibilityRole="button"
            className="shrink-0 flex-row items-center"
            onPress={onEditGoal}
          >
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-link">
              Edit goal
            </Text>
            <NativeWindLucideIcon
              className="text-text-link"
              icon={ChevronRight}
              size={16}
            />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}
