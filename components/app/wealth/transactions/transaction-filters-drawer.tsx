import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { TransactionDisplayType } from '@/api/types/wealth';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import {
  countActiveTransactionFilters,
  DEFAULT_TRANSACTION_FILTERS,
  type WealthTransactionFilters,
  type WealthTransactionFundOption,
  type WealthTransactionOrderOption,
} from '@/hooks/wealth/transactions/useWealthTransactions';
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
            Filter by type, fund scheme or investment order.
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
