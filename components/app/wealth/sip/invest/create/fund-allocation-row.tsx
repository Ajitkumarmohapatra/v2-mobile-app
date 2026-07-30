import { Text, View } from 'react-native';

import type { AllocationItem } from '@/api/types/wealth';
import {
  apportionAmount,
  toAllocationSlices,
} from '@/lib/wealth/fund-allocation';
import { formatSipAmount } from '@/lib/wealth/sip-summary';

export interface FundAllocationRowProps {
  /** Split published for the selected fund. Nothing renders when empty. */
  allocation: AllocationItem[] | null | undefined;
  /** Per-instalment amount the split is applied to. */
  amount: number;
}

/** Where each instalment goes, from `allocation` on `GET /wealth/funds`. */
export function FundAllocationRow({
  allocation,
  amount,
}: FundAllocationRowProps) {
  const slices = toAllocationSlices(allocation);
  if (!slices.length) return null;

  // Largest-remainder, so the parts always add back up to the amount above.
  const values = apportionAmount(slices, amount);

  return (
    <View className="w-full gap-space-12 rounded-small-card bg-bg-card p-space-16">
      <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-text-secondary">
        Where each instalment goes
      </Text>

      <View className="h-2 w-full flex-row overflow-hidden rounded-pill">
        {slices.map((slice) => (
          <View
            key={slice.key}
            style={{ flex: slice.percent, backgroundColor: slice.color }}
          />
        ))}
      </View>

      <View className="gap-space-8">
        {slices.map((slice, index) => (
          <View
            key={slice.key}
            className="w-full flex-row items-center gap-space-8"
          >
            <View
              className="size-2 rounded-full"
              style={{ backgroundColor: slice.color }}
            />
            <Text className="font-helvetica text-mobile-body-text leading-[14px] text-text-primary">
              {slice.label}
            </Text>
            <Text className="font-helvetica text-mobile-tertiary-text leading-[10px] text-text-secondary">
              {slice.percent}%
            </Text>
            <View className="flex-1" />
            <Text className="font-helvetica text-mobile-body-text leading-[14px] text-text-primary">
              {formatSipAmount(values[index])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
