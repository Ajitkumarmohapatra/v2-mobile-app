import type { AllocationItem } from '@/api/types/wealth';
import { HoldingIcon } from '@/components/app/wealth/sip/holding-icon';
import {
  toAllocationSlices,
  type AllocationSlice,
} from '@/lib/wealth/fund-allocation';
import { Text, View } from 'react-native';

function HoldingTile({
  slice,
  amount,
}: {
  slice: AllocationSlice;
  amount?: number;
}) {
  return (
    <View className="flex-1 items-center gap-2">
      <HoldingIcon size={32} slice={slice} />
      <View className="items-center gap-0.5">
        <Text
          className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
          numberOfLines={1}
        >
          {slice.label}
        </Text>
        <Text className="text-center font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
          {amount === undefined
            ? `${slice.percent}%`
            : `₹${amount.toLocaleString('en-IN')}`}
        </Text>
      </View>
    </View>
  );
}

function allocateInstalment(
  slices: AllocationSlice[],
  instalment: number,
): number[] {
  const roundedInstalment = Math.max(0, Math.round(instalment));
  const totalPercentage = slices.reduce(
    (total, slice) => total + slice.percent,
    0,
  );
  const exactAmounts = slices.map(
    (slice) => (roundedInstalment * slice.percent) / totalPercentage,
  );
  const roundedAmounts = exactAmounts.map(Math.floor);
  const remainingRupees =
    roundedInstalment -
    roundedAmounts.reduce((total, amount) => total + amount, 0);
  const largestRemainders = exactAmounts
    .map((amount, index) => ({
      index,
      fraction: amount - roundedAmounts[index],
    }))
    .sort((first, second) => second.fraction - first.fraction);

  for (let index = 0; index < remainingRupees; index++) {
    roundedAmounts[largestRemainders[index].index]++;
  }
  return roundedAmounts;
}

export function WhatsInsideCard({
  allocation,
  instalment,
  title = "What's inside",
}: {
  allocation: AllocationItem[] | null | undefined;
  title?: string;
  instalment?: number;
}) {
  const slices = toAllocationSlices(allocation).sort(
    (a, b) => b.percent - a.percent,
  );
  if (!slices.length) return null;
  const allocatedAmounts =
    instalment === undefined ? null : allocateInstalment(slices, instalment);

  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {title}
      </Text>
      <View className="w-full gap-4 rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-4">
        <View className="w-full flex-row items-start gap-2">
          {slices.map((slice, index) => (
            <HoldingTile
              key={slice.key}
              slice={slice}
              amount={allocatedAmounts?.[index]}
            />
          ))}
        </View>
        {instalment === undefined ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Asset allocation is indicative and may include other asset classes
            too.
          </Text>
        ) : null}
      </View>
    </View>
  );
}
