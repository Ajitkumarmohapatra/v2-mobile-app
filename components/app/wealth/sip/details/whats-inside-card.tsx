import type { AllocationItem } from '@/api/types/wealth';
import { HoldingIcon } from '@/components/app/wealth/sip/holding-icon';
import {
  toAllocationSlices,
  type AllocationSlice,
} from '@/lib/wealth/fund-allocation';
import { Text, View } from 'react-native';

function HoldingTile({ slice }: { slice: AllocationSlice }) {
  return (
    <View className="min-w-[30%] flex-1 items-center gap-2">
      <HoldingIcon size={32} slice={slice} />
      <Text
        className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        {slice.label} · {slice.percent}%
      </Text>
    </View>
  );
}

export function WhatsInsideCard({
  allocation,
  title = "What's inside",
}: {
  allocation: AllocationItem[] | null | undefined;
  title?: string;
}) {
  const slices = toAllocationSlices(allocation).sort(
    (a, b) => b.percent - a.percent,
  );
  if (!slices.length) return null;

  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {title}
      </Text>
      <View className="w-full gap-4 rounded-small-card border-[0.5px] border-border-subtle bg-bg-card p-4">
        <View className="w-full flex-row flex-wrap items-start justify-between gap-y-4">
          {slices.map((slice) => (
            <HoldingTile key={slice.key} slice={slice} />
          ))}
        </View>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          Asset allocation is indicative &amp; may include other asset classes
          too
        </Text>
      </View>
    </View>
  );
}
