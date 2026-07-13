import {
  AxisTrustLogo,
  IciciTrustLogo,
  SbiTrustLogo,
} from '@/components/ui/trust/trust-bank-logos';
import { View } from 'react-native';

/** Overlapping AMC logos (`5723:20392`). */
export function FundPartnerLogos({ size = 16 }: { size?: number }) {
  return (
    <View className="flex-row items-center">
      <View className="z-[3]">
        <IciciTrustLogo size={size} />
      </View>
      <View className="z-[2]" style={{ marginLeft: -3.594 }}>
        <SbiTrustLogo size={size} />
      </View>
      <View className="z-[1]" style={{ marginLeft: -3.594 }}>
        <AxisTrustLogo size={size} />
      </View>
    </View>
  );
}
