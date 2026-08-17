import { useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { cva } from 'class-variance-authority';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { InputErrorMessage } from '../input/input-error-message';
import { NativeWindLucideIcon } from '../nativewind-lucide-icon';
import {
  changeCalendarYear,
  getSelectableYears,
  resolveDateInputRange,
  resolveDatePartsInput,
  resolveNextDateParts,
} from './date-input-calendar';

export type DateInputValue = Date | string | null;

export interface DateInputPlaceholder {
  day?: string;
  month?: string;
  year?: string;
}

export interface DateInputProps {
  value?: DateInputValue;
  defaultValue?: DateInputValue;
  onChange?: (date: Date | null, formattedValue: string) => void;
  minDate?: Date | string;
  maxDate?: Date | string;
  disabled?: boolean;
  placeholder?: DateInputPlaceholder;
  className?: string;
  inputClassName?: string;
  iconClassName?: string;
  dropdownClassName?: string;
  error?: string;
  shakeSignal?: number;
  testID?: string;
}

interface DateParts {
  day: string;
  month: string;
  year: string;
}

interface CalendarCell {
  key: string;
  date: Date | null;
}

const DEFAULT_PLACEHOLDER = {
  day: 'DD',
  month: 'MM',
  year: 'YYYY',
} satisfies Required<DateInputPlaceholder>;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const rootVariants = cva('relative w-full gap-2', {
  variants: {
    disabled: {
      true: 'opacity-50',
      false: '',
    },
  },
  defaultVariants: { disabled: false },
});

const inputBoxVariants = cva(
  'min-h-control min-w-0 shrink  rounded-xl  border bg-bg-input-field px-3 py-4 text-center text-text-primary',
  {
    variants: {
      invalid: {
        true: 'border-semantic-error bg-semantic-error-bg',
        false: 'border-border-input',
      },
      disabled: {
        true: 'text-text-tertiary',
        false: '',
      },
    },
    defaultVariants: { invalid: false, disabled: false },
  },
);

const iconButtonVariants = cva(
  'min-h-control shrink self-stretch items-center justify-center  rounded-xl  border bg-bg-input-field',
  {
    variants: {
      invalid: {
        true: 'border-semantic-error bg-semantic-error-bg',
        false: 'border-border-input',
      },
      open: {
        true: 'border-border-focus',
        false: '',
      },
      disabled: {
        true: 'opacity-50',
        false: '',
      },
    },
    defaultVariants: { invalid: false, open: false, disabled: false },
  },
);

const dropdownVariants = cva(
  'w-full gap-3 rounded-large-card border border-border-subtle bg-bg-input-field p-4 shadow-card',
);

const calendarDayCellVariants = cva(
  'h-8 items-center justify-center rounded-input',
  {
    variants: {
      selected: {
        true: 'bg-brand-accent',
        false: '',
      },
      today: {
        true: 'border border-border-accent',
        false: '',
      },
      disabled: {
        true: 'opacity-40',
        false: '',
      },
      empty: {
        true: 'opacity-0',
        false: '',
      },
    },
    compoundVariants: [
      {
        selected: true,
        today: true,
        className: 'border-brand-accent',
      },
    ],
    defaultVariants: {
      selected: false,
      today: false,
      disabled: false,
      empty: false,
    },
  },
);

const inputTextClass =
  'font-mulish text-mobile-heading-3 leading-[150%] text-text-primary';

const calendarTextClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-primary';

const calendarMutedTextClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary';

/** Day-of-month cells carry a figure, so they take the mono face. */
const calendarDayTextClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary';

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isValidDateObject(date: Date) {
  return !Number.isNaN(date.getTime());
}

function parseDate(value: Date | string | null | undefined): Date | null {
  if (value == null) return null;

  if (value instanceof Date) {
    return isValidDateObject(value) ? startOfDay(value) : null;
  }

  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return buildDateParts(isoMatch[3], isoMatch[2], isoMatch[1]);
  }

  const displayMatch = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (displayMatch) {
    return buildDateParts(displayMatch[1], displayMatch[2], displayMatch[3]);
  }

  return null;
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function formatDate(date: Date) {
  return `${pad2(date.getDate())}-${pad2(date.getMonth() + 1)}-${date.getFullYear()}`;
}

function dateToParts(date: Date): DateParts {
  return {
    day: pad2(date.getDate()),
    month: pad2(date.getMonth() + 1),
    year: String(date.getFullYear()),
  };
}

function emptyParts(): DateParts {
  return { day: '', month: '', year: '' };
}

function buildDateParts(day: string, month: string, year: string) {
  const dd = Number(day);
  const mm = Number(month);
  const yyyy = Number(year);

  if (
    !Number.isInteger(dd) ||
    !Number.isInteger(mm) ||
    !Number.isInteger(yyyy)
  ) {
    return null;
  }

  if (dd < 1 || mm < 1 || mm > 12 || year.length !== 4) return null;

  const date = new Date(yyyy, mm - 1, dd);
  if (
    date.getFullYear() !== yyyy ||
    date.getMonth() !== mm - 1 ||
    date.getDate() !== dd
  ) {
    return null;
  }

  return startOfDay(date);
}

function isWithinRange(date: Date, minDate: Date | null, maxDate: Date | null) {
  const time = startOfDay(date).getTime();
  if (minDate && time < minDate.getTime()) return false;
  if (maxDate && time > maxDate.getTime()) return false;
  return true;
}

function sameDay(a: Date | null | undefined, b: Date | null | undefined) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function clampMonth(month: Date, minDate: Date | null, maxDate: Date | null) {
  const monthStart = startOfMonth(month);
  if (minDate && monthStart < startOfMonth(minDate))
    return startOfMonth(minDate);
  if (maxDate && monthStart > startOfMonth(maxDate))
    return startOfMonth(maxDate);
  return monthStart;
}

function getInitialMonth(
  selectedDate: Date | null,
  minDate: Date | null,
  maxDate: Date | null,
) {
  const today = startOfDay(new Date());
  const base = selectedDate ?? today;
  return clampMonth(base, minDate, maxDate);
}

function canMoveMonth(
  month: Date,
  direction: -1 | 1,
  minDate: Date | null,
  maxDate: Date | null,
) {
  const nextMonth = addMonths(month, direction);
  if (direction < 0 && minDate) return nextMonth >= startOfMonth(minDate);
  if (direction > 0 && maxDate) return nextMonth <= startOfMonth(maxDate);
  return true;
}

function generateCalendarMonthGrid(month: Date): CalendarCell[] {
  const firstDay = startOfMonth(month);
  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const cells: CalendarCell[] = [];

  for (let index = 0; index < firstDay.getDay(); index += 1) {
    cells.push({ key: `blank-start-${index}`, date: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(month.getFullYear(), month.getMonth(), day);
    cells.push({ key: formatDate(date), date });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ key: `blank-end-${cells.length}`, date: null });
  }

  return cells;
}

export function DateInput({
  value,
  defaultValue,
  onChange,
  minDate,
  maxDate,
  disabled = false,
  placeholder,
  className,
  inputClassName,
  iconClassName,
  dropdownClassName,
  error,
  shakeSignal,
  testID,
}: DateInputProps) {
  const colors = useThemeColors();
  const dayRef = useRef<TextInput>(null);
  const monthRef = useRef<TextInput>(null);
  const yearRef = useRef<TextInput>(null);
  const yearListRef = useRef<ScrollView>(null);
  const yearListPositioned = useRef(false);

  const controlled = value !== undefined;
  const parsedValue = parseDate(value);
  const parsedValueTime = parsedValue?.getTime() ?? null;
  const parsedDefaultValue = parseDate(defaultValue);
  const parsedMinDate = parseDate(minDate);
  const parsedMaxDate = parseDate(maxDate);
  const today = startOfDay(new Date());
  const { minDate: effectiveMinDate, maxDate: effectiveMaxDate } =
    resolveDateInputRange(parsedMinDate, parsedMaxDate, today);
  const initialDate = parsedValue ?? parsedDefaultValue;
  const [internalDate, setInternalDate] = useState<Date | null>(initialDate);
  const selectedDate = parsedValue ?? internalDate;
  const [parts, setParts] = useState<DateParts>(
    initialDate ? dateToParts(initialDate) : emptyParts(),
  );
  const [open, setOpen] = useState(false);
  const [yearSelectorOpen, setYearSelectorOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(
    getInitialMonth(initialDate, effectiveMinDate, effectiveMaxDate),
  );

  const mergedPlaceholder = {
    ...DEFAULT_PLACEHOLDER,
    ...placeholder,
  };
  const invalid = Boolean(error);
  const shakeStyle = useShakeOnSignal(shakeSignal);
  const calendarCells = useMemo(
    () => generateCalendarMonthGrid(visibleMonth),
    [visibleMonth],
  );
  const selectableYears = useMemo(
    () => getSelectableYears(effectiveMinDate, effectiveMaxDate),
    [effectiveMaxDate, effectiveMinDate],
  );
  const selectedYearIndex = selectableYears.indexOf(visibleMonth.getFullYear());
  const previousDisabled = !canMoveMonth(
    visibleMonth,
    -1,
    effectiveMinDate,
    effectiveMaxDate,
  );
  const nextDisabled = !canMoveMonth(
    visibleMonth,
    1,
    effectiveMinDate,
    effectiveMaxDate,
  );

  useEffect(() => {
    if (!controlled) return;
    setInternalDate(parsedValueTime != null ? new Date(parsedValueTime) : null);
    setParts(
      parsedValueTime != null
        ? dateToParts(new Date(parsedValueTime))
        : emptyParts(),
    );
  }, [controlled, parsedValueTime]);

  const commitDate = useCallback(
    (date: Date) => {
      if (!isWithinRange(date, effectiveMinDate, effectiveMaxDate)) return;

      const normalizedDate = startOfDay(date);
      const normalizedParts = dateToParts(normalizedDate);
      setParts(normalizedParts);
      setInternalDate(normalizedDate);
      setVisibleMonth(
        clampMonth(normalizedDate, effectiveMinDate, effectiveMaxDate),
      );
      onChange?.(normalizedDate, formatDate(normalizedDate));
    },
    [effectiveMaxDate, effectiveMinDate, onChange],
  );

  const applyDateParts = useCallback(
    (nextParts: DateParts) => {
      const result = resolveDatePartsInput(
        nextParts,
        effectiveMinDate,
        effectiveMaxDate,
      );
      if (result.status !== 'valid' || !result.date) {
        setInternalDate(null);
        onChange?.(null, result.formattedValue);
        return;
      }
      commitDate(result.date);
    },
    [commitDate, effectiveMaxDate, effectiveMinDate, onChange],
  );

  const updatePart = useCallback(
    (key: keyof DateParts, nextValue: string) => {
      const nextParts = resolveNextDateParts(parts, key, nextValue);
      if (nextParts === parts) return;

      const sanitized = nextParts[key];
      setParts(nextParts);

      if (key === 'day' && sanitized.length === 2) {
        monthRef.current?.focus();
      }
      if (key === 'month' && sanitized.length === 2) {
        yearRef.current?.focus();
      }
      if (key === 'month' && sanitized.length === 0 && parts.month.length > 0) {
        dayRef.current?.focus();
      }
      if (key === 'year' && sanitized.length === 0 && parts.year.length > 0) {
        monthRef.current?.focus();
      }

      applyDateParts(nextParts);
    },
    [applyDateParts, parts],
  );

  const handleBackspace = useCallback(
    (
      key: keyof DateParts,
      event: NativeSyntheticEvent<TextInputKeyPressEventData>,
    ) => {
      if (event.nativeEvent.key !== 'Backspace') return;
      if (key === 'month' && parts.month.length === 0) dayRef.current?.focus();
      if (key === 'year' && parts.year.length === 0) monthRef.current?.focus();
    },
    [parts.month.length, parts.year.length],
  );

  const toggleCalendar = useCallback(() => {
    if (disabled) return;
    setOpen((nextOpen) => {
      const willOpen = !nextOpen;
      if (willOpen) {
        // The calendar drops in below the fields, which is exactly where the
        // keyboard is. `keyboardShouldPersistTaps="handled"` means this press
        // does not dismiss it on its own, and nothing re-focuses afterwards —
        // the calendar is the input from here on.
        Keyboard.dismiss();
        setVisibleMonth(
          getInitialMonth(selectedDate, effectiveMinDate, effectiveMaxDate),
        );
      } else {
        setYearSelectorOpen(false);
      }
      return willOpen;
    });
  }, [disabled, effectiveMaxDate, effectiveMinDate, selectedDate]);

  const moveMonth = useCallback(
    (direction: -1 | 1) => {
      setYearSelectorOpen(false);
      setVisibleMonth((currentMonth) =>
        clampMonth(
          addMonths(currentMonth, direction),
          effectiveMinDate,
          effectiveMaxDate,
        ),
      );
    },
    [effectiveMaxDate, effectiveMinDate],
  );

  const selectYear = useCallback(
    (year: number) => {
      setVisibleMonth((currentMonth) =>
        changeCalendarYear(
          currentMonth,
          year,
          effectiveMinDate,
          effectiveMaxDate,
        ),
      );
      setYearSelectorOpen(false);
    },
    [effectiveMaxDate, effectiveMinDate],
  );

  const toggleYearSelector = useCallback(() => {
    setYearSelectorOpen((current) => {
      const willOpen = !current;
      if (willOpen) yearListPositioned.current = false;
      return willOpen;
    });
  }, []);

  const positionYearList = useCallback(() => {
    if (yearListPositioned.current || selectedYearIndex < 0) return;
    yearListPositioned.current = true;
    yearListRef.current?.scrollTo({
      animated: false,
      y: Math.max(0, selectedYearIndex * 40 - 80),
    });
  }, [selectedYearIndex]);

  const selectDate = useCallback(
    (date: Date) => {
      if (!isWithinRange(date, effectiveMinDate, effectiveMaxDate)) return;
      commitDate(date);
      setOpen(false);
      setYearSelectorOpen(false);
    },
    [commitDate, effectiveMaxDate, effectiveMinDate],
  );

  return (
    <View className={cn(rootVariants({ disabled }), className)} testID={testID}>
      <Animated.View className="flex w-full flex-row gap-1" style={shakeStyle}>
        <TextInput
          ref={dayRef}
          accessibilityLabel="Day"
          accessibilityState={{ disabled }}
          className={cn(
            inputBoxVariants({ invalid, disabled }),
            'basis-[22%]',
            inputTextClass,
            inputClassName,
          )}
          editable={!disabled}
          keyboardType="number-pad"
          maxLength={2}
          placeholder={mergedPlaceholder.day}
          placeholderTextColor={colors.text.placeholder}
          value={parts.day}
          onChangeText={(text) => updatePart('day', text)}
        />
        <TextInput
          ref={monthRef}
          accessibilityLabel="Month"
          accessibilityState={{ disabled }}
          className={cn(
            inputBoxVariants({ invalid, disabled }),
            'basis-[22%]',
            inputTextClass,
            inputClassName,
          )}
          editable={!disabled}
          keyboardType="number-pad"
          maxLength={2}
          placeholder={mergedPlaceholder.month}
          placeholderTextColor={colors.text.placeholder}
          value={parts.month}
          onChangeText={(text) => updatePart('month', text)}
          onKeyPress={(event) => handleBackspace('month', event)}
        />
        <TextInput
          ref={yearRef}
          accessibilityLabel="Year"
          accessibilityState={{ disabled }}
          className={cn(
            inputBoxVariants({ invalid, disabled }),
            'basis-[44%]',
            inputTextClass,
            inputClassName,
          )}
          editable={!disabled}
          keyboardType="number-pad"
          maxLength={4}
          placeholder={mergedPlaceholder.year}
          placeholderTextColor={colors.text.placeholder}
          value={parts.year}
          onChangeText={(text) => updatePart('year', text)}
          onKeyPress={(event) => handleBackspace('year', event)}
        />
        <Pressable
          accessibilityLabel="Open calendar"
          accessibilityRole="button"
          accessibilityState={{ disabled, expanded: open }}
          className={cn(
            iconButtonVariants({ invalid, open, disabled }),
            'basis-[12%]',
            iconClassName,
          )}
          disabled={disabled}
          onPress={toggleCalendar}
        >
          <NativeWindLucideIcon
            className="text-text-secondary"
            icon={Calendar}
            size={18}
          />
        </Pressable>
      </Animated.View>

      {open && !disabled ? (
        <View className={cn(dropdownVariants(), dropdownClassName)}>
          <View className="flex flex-row items-center justify-between">
            <Pressable
              accessibilityLabel="Previous month"
              accessibilityRole="button"
              accessibilityState={{ disabled: previousDisabled }}
              className="h-8 w-8 items-center justify-center rounded-input bg-bg-chip"
              disabled={previousDisabled}
              onPress={() => moveMonth(-1)}
            >
              <NativeWindLucideIcon
                className={cn(
                  'text-text-primary',
                  previousDisabled && 'text-text-tertiary',
                )}
                icon={ChevronLeft}
                size={18}
              />
            </Pressable>
            <View className="flex-row items-center gap-1">
              <Text className={calendarTextClass}>
                {MONTH_LABELS[visibleMonth.getMonth()]}
              </Text>
              <Pressable
                accessibilityHint="Opens the list of available years"
                accessibilityLabel={`Select year, currently ${visibleMonth.getFullYear()}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: yearSelectorOpen }}
                className={cn(
                  'h-8 flex-row items-center gap-1 rounded-input bg-bg-chip px-2',
                  yearSelectorOpen && 'border border-border-focus',
                )}
                onPress={toggleYearSelector}
              >
                <Text className={cn(calendarTextClass, 'font-mulish')}>
                  {visibleMonth.getFullYear()}
                </Text>
                <NativeWindLucideIcon
                  className={cn(
                    'text-text-secondary',
                    yearSelectorOpen && 'rotate-180 text-text-primary',
                  )}
                  icon={ChevronDown}
                  size={14}
                />
              </Pressable>
            </View>
            <Pressable
              accessibilityLabel="Next month"
              accessibilityRole="button"
              accessibilityState={{ disabled: nextDisabled }}
              className="h-8 w-8 items-center justify-center rounded-input bg-bg-chip"
              disabled={nextDisabled}
              onPress={() => moveMonth(1)}
            >
              <NativeWindLucideIcon
                className={cn(
                  'text-text-primary',
                  nextDisabled && 'text-text-tertiary',
                )}
                icon={ChevronRight}
                size={18}
              />
            </Pressable>
          </View>

          {yearSelectorOpen ? (
            <View className="max-h-[14rem] overflow-hidden rounded-input border border-border-subtle bg-bg-input-field">
              <ScrollView
                ref={yearListRef}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
                showsVerticalScrollIndicator
                onContentSizeChange={positionYearList}
              >
                {selectableYears.map((year) => {
                  const selected = year === visibleMonth.getFullYear();
                  return (
                    <Pressable
                      key={year}
                      accessibilityLabel={`Show year ${year}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      className={cn(
                        'h-10 flex-row items-center justify-between border-b border-border-subtle px-3',
                        selected && 'bg-brand-tint-light',
                      )}
                      onPress={() => selectYear(year)}
                    >
                      <Text
                        className={cn(
                          calendarTextClass,
                          selected && 'font-mulish-bold',
                        )}
                      >
                        {year}
                      </Text>
                      {selected ? (
                        <NativeWindLucideIcon
                          className="text-brand-secondary"
                          icon={Check}
                          size={16}
                          strokeWidth={2.5}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            <>
              <View className="flex flex-row flex-wrap">
                {WEEKDAYS.map((weekday) => (
                  <View
                    key={weekday}
                    className="basis-[14.285%] items-center justify-center py-1"
                  >
                    <Text className={calendarMutedTextClass}>{weekday}</Text>
                  </View>
                ))}
              </View>

              <View className="flex flex-row flex-wrap">
                {calendarCells.map((cell) => {
                  const cellDate = cell.date;
                  const empty = !cellDate;
                  const selected = sameDay(cellDate, selectedDate);
                  const isToday = sameDay(cellDate, today);
                  const cellDisabled =
                    empty ||
                    !sameMonth(cellDate, visibleMonth) ||
                    !isWithinRange(
                      cellDate,
                      effectiveMinDate,
                      effectiveMaxDate,
                    );

                  return (
                    <Pressable
                      key={cell.key}
                      accessibilityLabel={
                        cellDate ? `Select ${formatDate(cellDate)}` : undefined
                      }
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: cellDisabled,
                        selected,
                      }}
                      className="basis-[14.285%] p-1"
                      disabled={cellDisabled}
                      onPress={() => {
                        if (cellDate) selectDate(cellDate);
                      }}
                    >
                      <View
                        className={calendarDayCellVariants({
                          selected,
                          today: isToday && !selected,
                          disabled: cellDisabled,
                          empty,
                        })}
                      >
                        {cellDate ? (
                          <Text
                            className={cn(
                              calendarDayTextClass,
                              selected && 'text-text-on-accent',
                              cellDisabled && 'text-text-tertiary',
                            )}
                          >
                            {cellDate.getDate()}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>
      ) : null}
      {error ? (
        <View className="justify-center">
          <InputErrorMessage>{error}</InputErrorMessage>
        </View>
      ) : null}
    </View>
  );
}
