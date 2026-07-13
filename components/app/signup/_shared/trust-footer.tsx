import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { cn } from '@/lib/utils';

const ICICI = require('@/assets/images/trust/icici.png');
const SBI = require('@/assets/images/trust/sbi.png');
const AXIS = require('@/assets/images/trust/axis-logo.png');

export interface TrustFooterProps {
  className?: string;
  /** Referral expanded shows SEBI + RBI only. Default shows all three. */
  showSecureTag?: boolean;
}

const LOGO_SIZE = 20;

function BankLogo({ source }: { source: number }) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      contentFit="contain"
      source={source}
      style={{
        width: LOGO_SIZE,
        height: LOGO_SIZE,
        borderRadius: LOGO_SIZE / 2,
      }}
    />
  );
}

function ComplianceTag({ children }: { children: string }) {
  return (
    <Badge
      className="border-[0.5px] border-brand-accent bg-semantic-succ-bg"
      icon={<Text className="text-brand-icons">✦</Text>}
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
export function TrustFooter({
  className,
  showSecureTag = true,
}: TrustFooterProps) {
  return (
    <View
      className={cn(
        'w-full flex-row flex-wrap items-center gap-space-8',
        className,
      )}
    >
      {/* Overlapping partner-bank logos in a fixed-width stack. */}
      <View className="relative h-5 w-[52px]">
        <View className="absolute left-0 top-0 z-[3]">
          <BankLogo source={ICICI} />
        </View>
        <View className="absolute left-[16px] top-0 z-[2]">
          <BankLogo source={SBI} />
        </View>
        <View className="absolute left-[32px] top-0 z-[1]">
          <BankLogo source={AXIS} />
        </View>
      </View>
      <ComplianceTag>SEBI compliant</ComplianceTag>
      <ComplianceTag>RBI compliant</ComplianceTag>
      {showSecureTag ? <ComplianceTag>100% secure</ComplianceTag> : null}
    </View>
  );
}
