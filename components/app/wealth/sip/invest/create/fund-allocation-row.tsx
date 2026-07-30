import { Text, View } from 'react-native';

import type { AllocationItem } from '@/api/types/wealth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { formatSipAmount } from '@/lib/wealth/sip-summary';

const LABELS: Record<string, string> = {
  equity: 'Stocks',
  stocks: 'Stocks',
  fd: 'FD',
  debt: 'Debt',
  gold: 'Gold',
};

const SWATCHES = ['#2E6BE6', '#12B76A', '#C08A2E', '#7A5AF8', '#F04438'];

export interface FundAllocationRowProps {
  /** Split published for the selected fund. Nothing renders when empty. */
  allocation: AllocationItem[] | null | undefined;
  /** Per-instalment amount the split is applied to. */
  amount: number;
}

interface Slice {
  key: string;
  label: string;
  percentage: number;
  value: number;
  color: string;
}

/**
 * Split one instalment across the fund's own asset mix.
 *
 * Largest-remainder apportionment, so the parts always add back up to the
 * amount on screen — naive rounding leaves ₹100 split as ₹65 + ₹25 + ₹9.
 */
function buildSlices(allocation: AllocationItem[], amount: number): Slice[] {
  const usable = allocation.filter(
    (item) => Number.isFinite(item.percentage) && item.percentage > 0,
  );
  const total = usable.reduce((sum, item) => sum + item.percentage, 0);
  if (!usable.length || total <= 0) return [];

  const whole = Math.max(0, Math.floor(amount));
  const exact = usable.map((item) => (whole * item.percentage) / total);
  const floors = exact.map((value) => Math.floor(value));
  let remainder = whole - floors.reduce((sum, value) => sum + value, 0);

  const order = exact
    .map((value, index) => ({ index, fraction: value - floors[index] }))
    .sort((a, b) => b.fraction - a.fraction);

  for (const entry of order) {
    if (remainder <= 0) break;
    floors[entry.index] += 1;
    remainder -= 1;
  }

  return usable.map((item, index) => {
    const key = item.type.toLowerCase();
    return {
      key,
      label: LABELS[key] ?? item.type,
      percentage: Math.round((item.percentage / total) * 100),
      value: floors[index],
      color: SWATCHES[index % SWATCHES.length],
    };
  });
}

/** Where each instalment goes, from `allocation` on `GET /wealth/funds`. */
export function FundAllocationRow({
  allocation,
  amount,
}: FundAllocationRowProps) {
  const slices = allocation ? buildSlices(allocation, amount) : [];
  if (!slices.length) return null;

  return (
    <View className="w-full gap-space-12 rounded-small-card bg-bg-card p-space-16">
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        Where each instalment goes
      </Text>

      <View className="h-2 w-full flex-row overflow-hidden rounded-pill">
        {slices.map((slice) => (
          <View
            key={slice.key}
            style={{ flex: slice.percentage, backgroundColor: slice.color }}
          />
        ))}
      </View>

      <View className="gap-space-8">
        {slices.map((slice) => (
          <View
            key={slice.key}
            className="w-full flex-row items-center gap-space-8"
          >
            <View
              className="size-2 rounded-full"
              style={{ backgroundColor: slice.color }}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              {slice.label}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {slice.percentage}%
            </Text>
            <View className="flex-1" />
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              {formatSipAmount(slice.value)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
