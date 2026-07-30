import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { DrawerSheet } from '@/components/app/_shared/drawer-sheet';
import { Button } from '@/components/ui-v2/button';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  getFirstInstallmentDate,
  normalizeAllowedDates,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';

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

const DAYS_IN_PICKER = 31;

function formatInstallmentDate(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`;
}

export interface InvestDayRowProps {
  selectedDay: number;
  /** Days this fund allows. Empty means any day of the month. */
  allowedDates: number[];
  /** Where the first instalment lands for `selectedDay`. */
  firstInstallmentDate: Date;
  onSelectDay: (day: number) => void;
}

/**
 * Monthly SIP debit day.
 *
 * Exists because the date has to be the user's choice: it is the day money
 * leaves their account every month, and the screen used to pick it silently —
 * sometimes for the same day the SIP was created, before the mandate could
 * possibly be registered.
 */
export function InvestDayRow({
  selectedDay,
  allowedDates,
  firstInstallmentDate,
  onSelectDay,
}: InvestDayRowProps) {
  const [open, setOpen] = useState(false);
  const [draftDay, setDraftDay] = useState(selectedDay);

  const allowed = useMemo(
    () => normalizeAllowedDates(allowedDates),
    [allowedDates],
  );

  useEffect(() => {
    if (open) setDraftDay(selectedDay);
  }, [open, selectedDay]);

  const isAllowed = useCallback(
    (day: number) => allowed.length === 0 || allowed.includes(day),
    [allowed],
  );

  const confirm = useCallback(() => {
    onSelectDay(resolveAllowedSipDay(draftDay, allowed));
    setOpen(false);
  }, [allowed, draftDay, onSelectDay]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between rounded-small-card bg-bg-card p-space-16"
        onPress={() => setOpen(true)}
      >
        <View className="min-w-0 flex-1 gap-1">
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            Invest on day {selectedDay} of every month
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-secondary',
            })}
          >
            First instalment {formatInstallmentDate(firstInstallmentDate)}
          </Text>
        </View>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-link underline',
          })}
        >
          Change
        </Text>
      </Pressable>

      <DrawerSheet
        subtitle={
          allowed.length
            ? 'This fund debits on selected dates only.'
            : 'Money is debited on this day every month.'
        }
        title="Choose your investment day"
        visible={open}
        onClose={() => setOpen(false)}
        footer={
          <Button size="lg" widthStyle="fill" onPress={confirm}>
            Confirm day {resolveAllowedSipDay(draftDay, allowed)}
          </Button>
        }
      >
        <View className="flex-row flex-wrap gap-space-8">
          {Array.from({ length: DAYS_IN_PICKER }, (_, index) => index + 1).map(
            (day) => {
              const selectable = isAllowed(day);
              const selected = day === draftDay;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: !selectable }}
                  className={cn(
                    'size-11 items-center justify-center rounded-full border',
                    selected
                      ? 'border-brand-secondary bg-buttons-primary'
                      : 'border-border-input bg-bg-input-field',
                    !selectable && 'opacity-40',
                  )}
                  disabled={!selectable}
                  onPress={() => setDraftDay(day)}
                >
                  <Text
                    className={textStyleClassName(mobileTextStyles.body, {
                      colorClass: 'text-text-primary',
                    })}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            },
          )}
        </View>
        <Text
          className={cn(
            'pt-space-8',
            textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-secondary',
            }),
          )}
        >
          First instalment{' '}
          {formatInstallmentDate(
            getFirstInstallmentDate(resolveAllowedSipDay(draftDay, allowed)),
          )}
          . Your bank needs a few days to approve AutoPay before the first
          debit.
        </Text>
      </DrawerSheet>
    </>
  );
}
