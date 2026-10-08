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
  // Largest-remainder rounding keeps displayed rupees equal to the SIP amount.
  const totalAmount =
    instalment === undefined ? undefined : Math.max(0, Math.round(instalment));
  const weight = slices.reduce((sum, slice) => sum + slice.percent, 0);
  const exact = slices.map(
    (slice) => ((totalAmount ?? 0) * slice.percent) / weight,
  );
  const amounts = exact.map(Math.floor);
  const ranked = exact
    .map((value, index) => ({ index, fraction: value - amounts[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  const remainder =
    (totalAmount ?? 0) - amounts.reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < remainder; index++)
    amounts[ranked[index].index]++;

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
              amount={totalAmount === undefined ? undefined : amounts[index]}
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
