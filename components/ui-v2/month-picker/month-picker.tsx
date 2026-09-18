import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface MonthPickerProps {
  /** The selected month; only year and month are read. */
  value: Date | null;
  /** Earliest selectable month (inclusive). Default: this month. */
  minDate?: Date;
  /** Latest selectable month (inclusive). Default: 50 years out. */
  maxDate?: Date;
  /** Fires with the first day of the picked month. */
  onChange: (date: Date) => void;
  className?: string;
}

function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

/**
 * A month + year grid for dates where the day does not matter — a goal
 * deadline, a statement period. One tap per month, chevrons for the year.
 */
export function MonthPicker({
  value,
  minDate,
  maxDate,
  onChange,
  className,
}: MonthPickerProps) {
  const now = new Date();
  const min = monthIndex(minDate ?? now);
  const max = monthIndex(
    maxDate ?? new Date(now.getFullYear() + 50, now.getMonth(), 1),
  );
  const [year, setYear] = useState((value ?? minDate ?? now).getFullYear());
  const selected = value ? monthIndex(value) : null;
  const canPrev = year > Math.floor(min / 12);
  const canNext = year < Math.floor(max / 12);

  return (
    <View className={cn('w-full gap-3', className)}>
      <View className="w-full flex-row items-center justify-between">
        <Pressable
          accessibilityLabel="Previous year"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canPrev }}
          className="size-8 items-center justify-center rounded-input bg-bg-chip"
          disabled={!canPrev}
          onPress={() => setYear((y) => y - 1)}
        >
          <NativeWindLucideIcon
            className={canPrev ? 'text-text-primary' : 'text-text-tertiary'}
            icon={ChevronLeft}
            size={18}
          />
        </Pressable>
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {year}
        </Text>
        <Pressable
          accessibilityLabel="Next year"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canNext }}
          className="size-8 items-center justify-center rounded-input bg-bg-chip"
          disabled={!canNext}
          onPress={() => setYear((y) => y + 1)}
        >
          <NativeWindLucideIcon
            className={canNext ? 'text-text-primary' : 'text-text-tertiary'}
            icon={ChevronRight}
            size={18}
          />
        </Pressable>
      </View>

      <View className="w-full flex-row flex-wrap gap-2">
        {MONTHS.map((label, month) => {
          const index = year * 12 + month;
          const disabled = index < min || index > max;
          const isSelected = index === selected;
          return (
            <Pressable
              key={label}
              accessibilityLabel={`${label} ${year}`}
              accessibilityRole="button"
              accessibilityState={{ disabled, selected: isSelected }}
              className={cn(
                'grow basis-[22%] items-center justify-center rounded-pill border py-2',
                isSelected
                  ? 'border-brand-secondary bg-brand-secondary'
                  : 'border-border-input bg-bg-chip',
                disabled && 'opacity-40',
              )}
              disabled={disabled}
              onPress={() => {
                haptics.selection();
                onChange(new Date(year, month, 1));
              }}
            >
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-secondary-text leading-[150%]',
                  isSelected ? 'text-neutrals-white' : 'text-text-primary',
                )}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
