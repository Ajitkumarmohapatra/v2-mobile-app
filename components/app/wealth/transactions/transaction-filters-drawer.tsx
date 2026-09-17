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
import { TRANSACTION_STATUS_FILTER_OPTIONS } from '@/lib/wealth/transaction-display';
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
  const [typedDates, setTypedDates] = useState(NO_TYPED_DATES);
  const [dateInputsKey, setDateInputsKey] = useState(0);

  const resetDraft = useCallback((next: WealthTransactionFilters): void => {
    setDraft(next);
    setTypedDates(NO_TYPED_DATES);
    setDateInputsKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (open) resetDraft(filters);
  }, [filters, open, resetDraft]);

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
            <View key={dateInputsKey} className="gap-3">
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
