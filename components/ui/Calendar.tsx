import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export interface CalendarProps {
  value?: Date;
  onChange?: (date: Date) => void;
  month?: Date;
  onMonthChange?: (month: Date) => void;
  className?: string;
}

/** BM Design calendar grid — month view with selectable day cells. */
export function Calendar({
  value,
  onChange,
  month: monthProp,
  onMonthChange,
  className,
}: CalendarProps) {
  const colors = useThemeColors();
  const [internalMonth, setInternalMonth] = useState(() =>
    startOfMonth(new Date()),
  );
  const visibleMonth = monthProp ?? internalMonth;

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(visibleMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(visibleMonth), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });
    const rows: Date[][] = [];

    for (let index = 0; index < days.length; index += 7) {
      rows.push(days.slice(index, index + 7));
    }

    return rows;
  }, [visibleMonth]);

  const setMonth = (next: Date) => {
    if (monthProp) onMonthChange?.(next);
    else setInternalMonth(next);
  };

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityLabel="Previous month"
          accessibilityRole="button"
          className="rounded-pill bg-bg-icon-bg p-1"
          onPress={() => setMonth(addMonths(visibleMonth, -1))}
        >
          <Ionicons color={colors.text.primary} name="chevron-back" size={20} />
        </Pressable>
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-heading',
          })}
        >
          {format(visibleMonth, 'MMMM yyyy')}
        </Text>
        <Pressable
          accessibilityLabel="Next month"
          accessibilityRole="button"
          className="rounded-pill bg-bg-icon-bg p-1"
          onPress={() => setMonth(addMonths(visibleMonth, 1))}
        >
          <Ionicons
            color={colors.text.primary}
            name="chevron-forward"
            size={20}
          />
        </Pressable>
      </View>

      <View className="flex-row justify-between px-1">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => (
          <Text
            key={index}
            className={cn(
              'w-8 text-center',
              textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-secondary',
              }),
            )}
          >
            {label}
          </Text>
        ))}
      </View>

      <View className="gap-1">
        {weeks.map((week) => (
          <View
            key={week[0].toISOString()}
            className="flex-row justify-between"
          >
            {week.map((day) => (
              <CalendarDay
                key={day.toISOString()}
                date={day}
                inMonth={isSameMonth(day, visibleMonth)}
                selected={value ? isSameDay(day, value) : false}
                onPress={() => onChange?.(day)}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

export function CalendarDay({
  date,
  selected = false,
  inMonth = true,
  onPress,
}: {
  date: Date;
  selected?: boolean;
  inMonth?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={format(date, 'd MMMM yyyy')}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        'size-8 items-center justify-center rounded-pill',
        selected ? 'bg-brand-secondary' : 'bg-transparent',
        !inMonth && 'opacity-30',
      )}
      onPress={onPress}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: selected ? 'text-neutrals-white' : 'text-text-primary',
        })}
      >
        {format(date, 'd')}
      </Text>
    </Pressable>
  );
}
