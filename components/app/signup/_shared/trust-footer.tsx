import { Image } from 'expo-image';
import { View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { BankLogoCode, bankLogoSource } from '@/lib/assets';
import { cn } from '@/lib/utils';

const ICICI = bankLogoSource(BankLogoCode.Icici);
const SBI = bankLogoSource(BankLogoCode.Sbi);
const AXIS = bankLogoSource(BankLogoCode.Axis);

function BankLogo({ source }: { source: { uri: string } }) {
  return (
    <Image
      className="border bg-bg-icon-bg"
      contentFit="contain"
      source={source}
      style={{
        width: 18,
        height: 18,
        borderRadius: 20,
      }}
    />
  );
}

function ComplianceTag({ children }: { children: string }) {
  return (
    <Badge
      className="gap-0 border-[0.5px] border-brand-accent bg-semantic-succ-bg px-0"
      shape="pill"
      size="xs"
      textClassName="text-text-primary"
      variant="custom"
    >
      {children}
    </Badge>
  );
}

/** Enter Mobile / OTP footer — partner logos + SEBI/RBI compliance tags. */
export function TrustFooter() {
  return (
    <View
      className={cn(
        'relative flex w-full flex-row items-center justify-start gap-2',
      )}
    >
      <View className="relative flex shrink-0 flex-row items-center justify-center -space-x-1">
        <View className="z-[3]">
          <BankLogo source={ICICI} />
        </View>
        <View className="z-[2]">
          <BankLogo source={SBI} />
        </View>
        <View className="z-[1]">
          <BankLogo source={AXIS} />
        </View>
      </View>
      <View className="flex min-w-0 flex-1 flex-row flex-wrap items-center justify-start gap-1">
        <ComplianceTag>✦ SEBI compliant</ComplianceTag>
        <ComplianceTag>✦ RBI compliant</ComplianceTag>
        <ComplianceTag>✦ 100% secure</ComplianceTag>
      </View>
    </View>
  );
}
