import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import {
  countActiveTransactionFilters,
  DEFAULT_TRANSACTION_FILTERS,
  withFrequencyFilter,
  type WealthTransactionFilters,
  type WealthTransactionFrequencyFilter,
  type WealthTransactionFrequencyOption,
  type WealthTransactionFundOption,
  type WealthTransactionOrderOption,
  type WealthTransactionTypeFilter,
} from '@/hooks/wealth/transactions/useWealthTransactions';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

interface TransactionFiltersDrawerProps {
  open: boolean;
  filters: WealthTransactionFilters;
  frequencyOptions: WealthTransactionFrequencyOption[];
  fundOptions: WealthTransactionFundOption[];
  orderOptions: WealthTransactionOrderOption[];
  onApply: (filters: WealthTransactionFilters) => void;
  onClose: () => void;
}

const TYPE_OPTIONS: { value: WealthTransactionTypeFilter; label: string }[] = [
  { value: 'all', label: 'All movements' },
  { value: 'sip', label: 'SIP instalments' },
  { value: 'withdrawal', label: 'Withdrawals' },
];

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
  frequencyOptions,
  fundOptions,
  orderOptions,
  onApply,
  onClose,
}: TransactionFiltersDrawerProps) {
  const [draft, setDraft] = useState<WealthTransactionFilters>(filters);

  useEffect(() => {
    if (open) setDraft(filters);
  }, [filters, open]);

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

  const frequencySelectOptions = useMemo(
    () => [
      { value: '', label: 'Any frequency' },
      ...frequencyOptions.map((option) => ({
        value: option.value,
        label: `${option.label} (${option.count})`,
      })),
    ],
    [frequencyOptions],
  );

  /**
   * Only the orders that run on the chosen cadence.
   *
   * The two selects would otherwise contradict each other: picking Daily and
   * then a monthly order reads as a valid pair of choices and lists nothing.
   */
  const orderSelectOptions = useMemo(
    () =>
      withSelectedValue(
        [
          { value: '', label: 'All orders' },
          ...orderOptions
            .filter(
              (option) =>
                !draft.frequency || option.frequency === draft.frequency,
            )
            .map((option) => ({
              value: option.value,
              label: option.label,
            })),
        ],
        draft.orderId,
        (value) => `${value} · No transactions`,
      ),
    [draft.frequency, draft.orderId, orderOptions],
  );

  /**
   * Picking a cadence also picks SIP instalments, and drops an order that does
   * not run on it — leaving it selected would filter to an empty list through a
   * control the user can no longer see.
   */
  const selectFrequency = (value: WealthTransactionFrequencyFilter): void => {
    setDraft((current) => {
      const next = withFrequencyFilter(current, value);
      const order = orderOptions.find(
        (option) => option.value === current.orderId,
      );
      const keepsOrder = !value || !order || order.frequency === value;
      return keepsOrder ? next : { ...next, orderId: '' };
    });
  };

  return (
    <Drawer maxHeight="screen-safe" open={open} scrollable onClose={onClose}>
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Filter history
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Filter by movement type, SIP frequency, fund scheme, or investment
            order.
          </Text>
        </View>

        <View className="gap-6">
          <FilterSection title="Type">
            <SelectInput
              options={TYPE_OPTIONS}
              value={draft.type}
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  type: value as WealthTransactionTypeFilter,
                  frequency: value === 'sip' ? current.frequency : '',
                }))
              }
            />
          </FilterSection>

          <FilterSection title="SIP frequency">
            <SelectInput
              disabled={frequencySelectOptions.length <= 1}
              options={frequencySelectOptions}
              value={draft.frequency}
              onValueChange={(value) =>
                selectFrequency(value as WealthTransactionFrequencyFilter)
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
            onPress={() => {
              logEvent(
                ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_APPLIED,
                {
                  active_filter_count: countActiveTransactionFilters(draft),
                  has_type_filter: draft.type !== 'all',
                  has_frequency_filter: Boolean(draft.frequency),
                  has_fund_filter: Boolean(draft.fund),
                  has_order_filter: Boolean(draft.orderId),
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
            onPress={() => setDraft(DEFAULT_TRANSACTION_FILTERS)}
          >
            Reset
          </Button>
        </View>
      </View>
    </Drawer>
  );
}
