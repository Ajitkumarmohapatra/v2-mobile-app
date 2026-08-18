import { DrawerSheet } from '@/components/app/_shared/drawer-sheet';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import {
  getFirstInstallmentDate,
  normalizeAllowedDates,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';
import { formatWealthDate } from '@/lib/wealth/next-payment-date';
import { CalendarDays } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const DAYS_IN_PICKER = 31;
/** Calendar grid is capped at a week's worth of columns. */
const COLUMNS = 7;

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
 *
 * The date shown here is the only one in the app the device works out, and it
 * has to be: this runs *before* an order exists, so there is nothing for
 * core-server to have scheduled yet. It is the `startDate` being composed for
 * the upsert, not a report of one — every screen past this point reads the
 * backend's own date through `next-payment-date`. It renders through that
 * module's formatter so the day the user picks here is worded exactly as the
 * day the consent screen confirms back to them.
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
        className="w-full flex-row  items-center justify-between rounded-xl bg-bg-card p-4"
        onPress={() => setOpen(true)}
      >
        <View className="mr-3 size-9 shrink-0 items-center justify-center rounded-[6.5px] bg-bg-elevated">
          <NativeWindLucideIcon
            className="text-brand-icons"
            icon={CalendarDays}
            size={18}
          />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-primary">
            Invest on day <Text className="font-mulish">{selectedDay}</Text> of
            every month
          </Text>
          <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
            First instalment{' '}
            <Numerals>{formatWealthDate(firstInstallmentDate) ?? ''}</Numerals>
          </Text>
        </View>
        <Button variant="link" size="xs" onPress={() => setOpen(true)}>
          Change
        </Button>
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
            {`Confirm day ${resolveAllowedSipDay(draftDay, allowed)}`}
          </Button>
        }
      >
        <View className="-mx-1 flex-row flex-wrap">
          {Array.from({ length: DAYS_IN_PICKER }, (_, index) => index + 1).map(
            (day) => {
              const selectable = isAllowed(day);
              const selected = day === draftDay;
              return (
                <View
                  key={day}
                  className={cn(
                    'items-center px-1 py-1',
                    !selectable ? 'hidden' : '',
                  )}
                  style={{ width: `${100 / COLUMNS}%` }}
                >
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled: !selectable }}
                    className={cn(
                      'aspect-square w-full max-w-[100/7%] items-center justify-center rounded-full border',
                      selected
                        ? 'border-brand-secondary bg-buttons-primary'
                        : 'border-border-input bg-bg-input-field',
                    )}
                    disabled={!selectable}
                    onPress={() => {
                      if (selected) return;
                      haptics.selection();
                      setDraftDay(day);
                    }}
                  >
                    <Text
                      className={cn(
                        'font-mulish text-mobile-body-text leading-[150%]',
                        selected ? 'text-text-on-accent' : 'text-text-primary',
                      )}
                    >
                      {day}
                    </Text>
                  </Pressable>
                </View>
              );
            },
          )}
        </View>
        <Text
          className={cn(
            'pt-4',
            'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary',
          )}
        >
          First instalment{' '}
          <Numerals>
            {formatWealthDate(
              getFirstInstallmentDate(resolveAllowedSipDay(draftDay, allowed)),
            ) ?? ''}
          </Numerals>
          . Your bank needs a few days to approve AutoPay before the first
          debit.
        </Text>
      </DrawerSheet>
    </>
  );
}
