import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import { Tag } from '@/components/ui/tag/tag';
import { AxisTrustLogo, IciciTrustLogo, SbiTrustLogo } from '@/components/ui/trust/trust-bank-logos';

export interface TrustFooterProps {
  className?: string;
}

/** Enter Mobile / OTP footer — partner logos + SEBI/RBI compliance tags. */
export function TrustFooter({ className }: TrustFooterProps) {
  return (
    <View
      className={cn(
        'w-full flex-row flex-nowrap items-center gap-space-8',
        className,
      )}
    >
      <View className="flex-row items-center">
        <View className="z-[3] -mr-[4.5px]">
          <IciciTrustLogo />
        </View>
        <View className="z-[2] -mr-[4.5px]">
          <SbiTrustLogo />
        </View>
        <View className="z-[1]">
          <AxisTrustLogo />
        </View>
      </View>
      <Tag
        icon={<Text className="text-brand-icons">✦</Text>}
        variant="compliance"
      >
        SEBI compliant
      </Tag>
      <Tag
        icon={<Text className="text-brand-icons">✦</Text>}
        variant="compliance"
      >
        RBI compliant
      </Tag>
      <Tag
        icon={<Text className="text-brand-icons">✦</Text>}
        variant="compliance"
      >
        100% secure
      </Tag>
    </View>
  );
}
