import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  TransactionDisplayStatus,
  TransactionDisplayType,
} from '@/api/types/wealth';
import { Button } from '@/components/ui-v2/button';
import { DateInput } from '@/components/ui-v2/date-input';
import { Drawer } from '@/components/ui-v2/drawer';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import {
  countActiveTransactionFilters,
  DEFAULT_TRANSACTION_FILTERS,
  type WealthTransactionFilters,
  type WealthTransactionFundOption,
  type WealthTransactionOrderOption,
} from '@/hooks/wealth/transactions/useWealthTransactions';
import {
  getTransactionDayKey,
  transactionDayKeyDaysAgo,
} from '@/lib/wealth/transaction-display';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

interface TransactionFiltersDrawerProps {
  open: boolean;
  filters: WealthTransactionFilters;
  fundOptions: WealthTransactionFundOption[];
  orderOptions: WealthTransactionOrderOption[];
  onApply: (filters: WealthTransactionFilters) => void;
  onClose: () => void;
}

const TYPE_OPTIONS = [
  { value: '', label: 'All' },
  { value: TransactionDisplayType.INVESTMENT, label: 'Investments' },
  { value: TransactionDisplayType.WITHDRAWAL, label: 'Withdrawals' },
];

/** The statuses core-server publishes, in lifecycle order. */
const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: TransactionDisplayStatus.SCHEDULED, label: 'Scheduled' },
  {
    value: TransactionDisplayStatus.PAYMENT_RECEIVED,
    label: 'Getting invested',
  },
  { value: TransactionDisplayStatus.PROCESSING, label: 'Processing' },
  { value: TransactionDisplayStatus.INVESTED, label: 'Invested' },
  { value: TransactionDisplayStatus.SUCCESSFUL, label: 'Processed' },
  { value: TransactionDisplayStatus.FAILED, label: 'Failed' },
  { value: TransactionDisplayStatus.CANCELLED, label: 'Cancelled' },
  { value: TransactionDisplayStatus.REVERSED, label: 'Reversed' },
];

/** A picked calendar day as the `YYYY-MM-DD` key the filter compares on. */
function dayKey(date: Date | null): string {
  if (!date) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

type DateRange = Pick<WealthTransactionFilters, 'from' | 'to'>;
type DatePreset = 'any' | 'last3' | 'last7' | 'last30' | 'month' | 'custom';

/**
 * The ranges people actually reach for, resolved against today in IST so they
 * agree with the day the rows display. `custom` is the only one that shows
 * the two pickers; every other choice is one tap.
 */
const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: 'last3', label: 'Last 3 days' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom range' },
];

function presetRange(preset: DatePreset, now = new Date()): DateRange {
  const today = getTransactionDayKey(now) ?? '';
  switch (preset) {
    case 'last3':
      return { from: transactionDayKeyDaysAgo(3, now) ?? '', to: today };
    case 'last7':
      return { from: transactionDayKeyDaysAgo(7, now) ?? '', to: today };
    case 'last30':
      return { from: transactionDayKeyDaysAgo(30, now) ?? '', to: today };
    case 'month':
      return { from: `${today.slice(0, 7)}-01`, to: today };
    default:
      return { from: '', to: '' };
  }
}

/** The preset a range came from, so a deep link reads as the choice it is. */
function presetFor(range: DateRange, now = new Date()): DatePreset {
  if (!range.from && !range.to) return 'any';
  for (const preset of ['last3', 'last7', 'last30', 'month'] as const) {
    const candidate = presetRange(preset, now);
    if (candidate.from === range.from && candidate.to === range.to) {
      return preset;
    }
  }
  return 'custom';
}

function withSelectedValue(
  options: { value: string; label: string }[],
  selected: string,
  missingLabel: (value: string) => string,
): { value: string; label: string }[] {
  if (!selected || options.some((option) => option.value === selected)) {
    return options;
  }
  return [...options, { value: selected, label: missingLabel(selected) }];
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-1">
      <Text className="font-mulish-bold text-mobile-secondary-text uppercase leading-[150%] text-text-secondary">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function TransactionFiltersDrawer({
  open,
  filters,
  fundOptions,
  orderOptions,
  onApply,
  onClose,
}: TransactionFiltersDrawerProps) {
  const [draft, setDraft] = useState<WealthTransactionFilters>(filters);
  const [datePreset, setDatePreset] = useState<DatePreset>(() =>
    presetFor(filters),
  );

  useEffect(() => {
    if (!open) return;
    setDraft(filters);
    setDatePreset(presetFor(filters));
  }, [filters, open]);

  const pickDatePreset = (value: string) => {
    const preset = value as DatePreset;
    setDatePreset(preset);
    // A preset owns both bounds; custom keeps whatever was there so switching
    // to it from a preset starts from that range rather than from nothing.
    if (preset !== 'custom') {
      setDraft((current) => ({ ...current, ...presetRange(preset) }));
    }
  };

  const fundSelectOptions = useMemo(
    () =>
      withSelectedValue(
        [
          { value: '', label: 'All funds' },
          ...fundOptions.map((option) => ({
            value: option.value,
            label: `${option.label} (${option.count})`,
          })),
        ],
        draft.fund,
        (value) => `${value} (0)`,
      ),
    [draft.fund, fundOptions],
  );

  const orderSelectOptions = useMemo(
    () =>
      withSelectedValue(
        [
          { value: '', label: 'All orders' },
          ...orderOptions.map((option) => ({
            value: option.value,
            label: option.label,
          })),
        ],
        draft.orderId,
        (value) => `${value} · No transactions`,
      ),
    [draft.orderId, orderOptions],
  );

  return (
    <Drawer maxHeight="screen-safe" open={open} scrollable onClose={onClose}>
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Filter history
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Filter by type, status, date, fund scheme or investment order.
          </Text>
        </View>

        <View className="gap-6">
          <FilterSection title="Transaction type">
            <SelectInput
              options={TYPE_OPTIONS}
              value={draft.type}
              onValueChange={(type) =>
                setDraft((current) => ({ ...current, type }))
              }
            />
          </FilterSection>

          <FilterSection title="Status">
            <SelectInput
              options={STATUS_OPTIONS}
              value={draft.status}
              onValueChange={(status) =>
                setDraft((current) => ({ ...current, status }))
              }
            />
          </FilterSection>

          <FilterSection title="Date range">
            <SelectInput
              options={DATE_PRESETS}
              value={datePreset}
              onValueChange={pickDatePreset}
            />
            {datePreset === 'custom' ? (
              <View className="gap-3 pt-2">
                <View className="gap-1">
                  <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                    From
                  </Text>
                  <DateInput
                    maxDate={draft.to || undefined}
                    value={draft.from || null}
                    onChange={(date) =>
                      setDraft((current) => ({
                        ...current,
                        from: dayKey(date),
                      }))
                    }
                  />
                </View>
                <View className="gap-1">
                  <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                    To
                  </Text>
                  <DateInput
                    minDate={draft.from || undefined}
                    value={draft.to || null}
                    onChange={(date) =>
                      setDraft((current) => ({ ...current, to: dayKey(date) }))
                    }
                  />
                </View>
              </View>
            ) : null}
          </FilterSection>

          <FilterSection title="Investment order">
            <SelectInput
              disabled={orderSelectOptions.length <= 1}
              options={orderSelectOptions}
              value={draft.orderId}
              onValueChange={(orderId) =>
                setDraft((current) => ({ ...current, orderId }))
              }
            />
          </FilterSection>

          <FilterSection title="Fund scheme">
            <SelectInput
              disabled={fundSelectOptions.length <= 1}
              options={fundSelectOptions}
              value={draft.fund}
              onValueChange={(fund) =>
                setDraft((current) => ({ ...current, fund }))
              }
            />
          </FilterSection>
        </View>

        <View className="flex-row gap-2">
          <Button
            className="flex-1"
            size="lg"
            onPress={() => {
              logEvent(
                ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_APPLIED,
                {
                  active_filter_count: countActiveTransactionFilters(draft),
                  has_type_filter: Boolean(draft.type),
                  has_fund_filter: Boolean(draft.fund),
                  has_order_filter: Boolean(draft.orderId),
                  has_status_filter: Boolean(draft.status),
                  has_date_filter: Boolean(draft.from || draft.to),
                },
              );
              onApply(draft);
              onClose();
            }}
          >
            Apply
          </Button>
          <Button
            className="flex-1"
            size="lg"
            status={
              countActiveTransactionFilters(draft) === 0
                ? 'disabled'
                : 'default'
            }
            variant="outline"
            onPress={() => {
              setDraft(DEFAULT_TRANSACTION_FILTERS);
              setDatePreset('any');
            }}
          >
            Reset
          </Button>
        </View>
      </View>
    </Drawer>
  );
}
