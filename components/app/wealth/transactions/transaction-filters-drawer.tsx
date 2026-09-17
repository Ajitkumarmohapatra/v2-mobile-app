import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { TransactionDisplayType } from '@/api/types/wealth';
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
  displayDateToIso,
  isCompleteDisplayDate,
  toIsoDate,
} from '@/lib/utils/iso-date';
import {
  getTransactionDayKey,
  TRANSACTION_STATUS_FILTER_OPTIONS,
  transactionDayKeyDaysAgo,
} from '@/lib/wealth/transaction-display';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Text, View } from 'react-native';

interface TransactionFiltersDrawerProps {
  open: boolean;
  filters: WealthTransactionFilters;
  fundOptions: WealthTransactionFundOption[];
  orderOptions: WealthTransactionOrderOption[];
  onApply: (filters: WealthTransactionFilters) => void;
  onClose: () => void;
}

type DateField = 'dateFrom' | 'dateTo';
type DateIssue = 'incomplete' | 'invalid' | null;
type DateRange = Pick<WealthTransactionFilters, DateField>;
type DatePreset = 'any' | 'last3' | 'last7' | 'last30' | 'month' | 'custom';

const NO_TYPED_DATES: Record<DateField, string> = { dateFrom: '', dateTo: '' };

const TYPE_OPTIONS = [
  { value: '', label: 'All' },
  { value: TransactionDisplayType.INVESTMENT, label: 'Investments' },
  { value: TransactionDisplayType.WITHDRAWAL, label: 'Withdrawals' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  ...TRANSACTION_STATUS_FILTER_OPTIONS.map(({ value, label }) => ({
    value,
    label,
  })),
];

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
      return {
        dateFrom: transactionDayKeyDaysAgo(3, now) ?? '',
        dateTo: today,
      };
    case 'last7':
      return {
        dateFrom: transactionDayKeyDaysAgo(7, now) ?? '',
        dateTo: today,
      };
    case 'last30':
      return {
        dateFrom: transactionDayKeyDaysAgo(30, now) ?? '',
        dateTo: today,
      };
    case 'month':
      return { dateFrom: `${today.slice(0, 7)}-01`, dateTo: today };
    default:
      return { dateFrom: '', dateTo: '' };
  }
}

/** The preset a range came from, so a deep link reads as the choice it is. */
function presetFor(range: DateRange, now = new Date()): DatePreset {
  if (!range.dateFrom && !range.dateTo) return 'any';
  for (const preset of ['last3', 'last7', 'last30', 'month'] as const) {
    const candidate = presetRange(preset, now);
    if (
      candidate.dateFrom === range.dateFrom &&
      candidate.dateTo === range.dateTo
    ) {
      return preset;
    }
  }
  return 'custom';
}

function typedDateIssue(formattedValue: string): DateIssue {
  if (!formattedValue.replace(/-/g, '')) return null;
  return isCompleteDisplayDate(formattedValue) ? 'invalid' : 'incomplete';
}

function typedDateError(
  field: DateField,
  formattedValue: string,
  draft: WealthTransactionFilters,
): string {
  const iso = displayDateToIso(formattedValue);
  if (!iso) return 'Enter a valid date.';
  if (field === 'dateFrom' && draft.dateTo && iso > draft.dateTo) {
    return 'Start date must be on or before the end date.';
  }
  if (field === 'dateTo' && draft.dateFrom && iso < draft.dateFrom) {
    return 'End date must be on or after the start date.';
  }
  if (iso > toIsoDate(new Date())) return 'Date can’t be in the future.';
  return 'Enter a valid date.';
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

function DateRangeField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-1">
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        {label}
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
  const [typedDates, setTypedDates] = useState(NO_TYPED_DATES);
  const [dateInputsKey, setDateInputsKey] = useState(0);

  const resetDraft = useCallback((next: WealthTransactionFilters): void => {
    setDraft(next);
    setDatePreset(presetFor(next));
    setTypedDates(NO_TYPED_DATES);
    setDateInputsKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (open) resetDraft(filters);
  }, [filters, open, resetDraft]);

  const pickDatePreset = (value: string): void => {
    const preset = value as DatePreset;
    setDatePreset(preset);
    // The pickers remount on every choice, so nothing half-typed under one
    // preset can block Apply under the next. A preset owns both bounds; custom
    // keeps whatever was there so switching to it from a preset starts from
    // that range rather than from nothing.
    setTypedDates(NO_TYPED_DATES);
    setDateInputsKey((key) => key + 1);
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

  const changeDate =
    (field: DateField) => (date: Date | null, formattedValue: string) => {
      setTypedDates((current) => ({ ...current, [field]: formattedValue }));
      setDraft((current) => ({
        ...current,
        [field]: date ? toIsoDate(date) : '',
      }));
    };

  const dateIssue = (field: DateField): DateIssue =>
    draft[field] ? null : typedDateIssue(typedDates[field]);

  const dateError = (field: DateField): string | undefined =>
    dateIssue(field) === 'invalid'
      ? typedDateError(field, typedDates[field], draft)
      : undefined;

  const applyDraft = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_APPLIED, {
      active_filter_count: countActiveTransactionFilters(draft),
      has_date_filter: Boolean(draft.dateFrom || draft.dateTo),
      has_type_filter: Boolean(draft.type),
      has_status_filter: Boolean(draft.status),
      has_fund_filter: Boolean(draft.fund),
      has_order_filter: Boolean(draft.orderId),
    });
    onApply(draft);
    onClose();
  };

  const canApply = !dateIssue('dateFrom') && !dateIssue('dateTo');

  return (
    <Drawer maxHeight="screen-safe" open={open} scrollable onClose={onClose}>
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Filter history
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Find transactions by date, status, type, fund or investment order.
          </Text>
        </View>

        <View className="gap-6">
          <FilterSection title="Date range">
            <SelectInput
              options={DATE_PRESETS}
              value={datePreset}
              onValueChange={pickDatePreset}
            />
            {datePreset === 'custom' ? (
              <View key={dateInputsKey} className="gap-3 pt-2">
                <DateRangeField label="From">
                  <DateInput
                    defaultValue={draft.dateFrom || null}
                    error={dateError('dateFrom')}
                    maxDate={draft.dateTo || undefined}
                    onChange={changeDate('dateFrom')}
                  />
                </DateRangeField>
                <DateRangeField label="To">
                  <DateInput
                    defaultValue={draft.dateTo || null}
                    error={dateError('dateTo')}
                    minDate={draft.dateFrom || undefined}
                    onChange={changeDate('dateTo')}
                  />
                </DateRangeField>
              </View>
            ) : null}
          </FilterSection>

          <FilterSection title="Transaction type">
            <SelectInput
              options={TYPE_OPTIONS}
              value={draft.type}
              onValueChange={(type) =>
                setDraft((current) => ({ ...current, type }))
              }
            />
          </FilterSection>

          <FilterSection title="Transaction status">
            <SelectInput
              options={STATUS_OPTIONS}
              value={draft.status}
              onValueChange={(status) =>
                setDraft((current) => ({ ...current, status }))
              }
            />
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
            status={canApply ? 'default' : 'disabled'}
            onPress={applyDraft}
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
            onPress={() => resetDraft(DEFAULT_TRANSACTION_FILTERS)}
          >
            Reset
          </Button>
        </View>
      </View>
    </Drawer>
  );
}
