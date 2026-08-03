import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import {
  DEFAULT_TRANSACTION_FILTERS,
  type WealthTransactionFilters,
  type WealthTransactionFundOption,
  type WealthTransactionOrderOption,
  type WealthTransactionTypeFilter,
} from '@/hooks/wealth/transactions/useWealthTransactions';

interface TransactionFiltersDrawerProps {
  open: boolean;
  filters: WealthTransactionFilters;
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

function countActiveFilters(filters: WealthTransactionFilters): number {
  return (
    (filters.type === 'all' ? 0 : 1) +
    (filters.fund ? 1 : 0) +
    (filters.orderId ? 1 : 0)
  );
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-space-8 rounded-small-card border border-border-subtle bg-bg-page p-space-12">
      <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] tracking-widest text-text-secondary">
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

  useEffect(() => {
    if (open) setDraft(filters);
  }, [filters, open]);

  const fundSelectOptions = useMemo(
    () => [
      { value: '', label: 'All funds' },
      ...fundOptions.map((option) => ({
        value: option.value,
        label: `${option.label} (${option.count})`,
      })),
    ],
    [fundOptions],
  );
  const orderSelectOptions = useMemo(
    () => [
      { value: '', label: 'All orders' },
      ...orderOptions.map((option) => ({
        value: option.value,
        label: `${option.label} (${option.count})`,
      })),
    ],
    [orderOptions],
  );

  return (
    <Drawer open={open} scrollable onClose={onClose}>
      <View className="gap-space-16 pb-space-8">
        <View className="gap-1">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Filter transactions
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Filter by movement type, fund scheme, or investment order.
          </Text>
        </View>

        <FilterSection title="Type">
          <SelectInput
            options={TYPE_OPTIONS}
            value={draft.type}
            onValueChange={(value) =>
              setDraft((current) => ({
                ...current,
                type: value as WealthTransactionTypeFilter,
              }))
            }
          />
        </FilterSection>

        <FilterSection title="Investment order">
          <SelectInput
            disabled={orderOptions.length === 0}
            options={orderSelectOptions}
            value={draft.orderId}
            onValueChange={(orderId) =>
              setDraft((current) => ({ ...current, orderId }))
            }
          />
        </FilterSection>

        <FilterSection title="Fund scheme">
          <SelectInput
            disabled={fundOptions.length === 0}
            options={fundSelectOptions}
            value={draft.fund}
            onValueChange={(fund) =>
              setDraft((current) => ({ ...current, fund }))
            }
          />
        </FilterSection>

        <View className="flex-row gap-space-8">
          <Button
            className="flex-1"
            size="lg"
            onPress={() => {
              const activeFilterCount = countActiveFilters(draft);
              logEvent(
                ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_APPLIED,
                {
                  active_filter_count: activeFilterCount,
                  has_type_filter: draft.type !== 'all',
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
            status={countActiveFilters(draft) === 0 ? 'disabled' : 'default'}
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
