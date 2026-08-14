import { HOLDING_ART } from '@/components/app/wealth/sip/holding-icons';
import type { AllocationSlice } from '@/lib/wealth/fund-allocation';
import { Image } from 'expo-image';
import { IndianRupee } from 'lucide-react-native';
import { View } from 'react-native';

export function HoldingIcon({
  slice,
  size,
}: {
  slice: AllocationSlice;
  size: number;
}) {
  const art = HOLDING_ART[slice.bucket];
  if (art) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={art}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <View
      className="items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 4),
        backgroundColor: `${slice.color}26`,
      }}
    >
      <IndianRupee
        color={slice.color}
        size={Math.round(size * 0.62)}
        strokeWidth={2.5}
      />
    </View>
  );
}
