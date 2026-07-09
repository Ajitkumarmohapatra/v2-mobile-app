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
        'w-full flex-row flex-nowrap items-center gap-space-4 overflow-hidden',
        className,
      )}
    >
      {/* Logo stack without negative margin — absolute overlap in fixed width. */}
      <View className="relative h-5 w-[52px]">
        <View className="absolute left-0 top-0 z-[3]">
          <IciciTrustLogo />
        </View>
        <View className="absolute left-[16px] top-0 z-[2]">
          <SbiTrustLogo />
        </View>
        <View className="absolute left-[32px] top-0 z-[1]">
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
