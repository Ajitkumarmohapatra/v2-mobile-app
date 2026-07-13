import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { cn } from '@/lib/utils';

const AMC_BASE = 'https://assets.blinkmoney.in/mobile-app/images/amc';
const ICICI = { uri: `${AMC_BASE}/icici_blinkmoney.png` };
const SBI = { uri: `${AMC_BASE}/sbi_blinkmoney.png` };
const AXIS = { uri: `${AMC_BASE}/axis_blinkmoney.png` };

export interface TrustFooterProps {
  className?: string;
  /** Referral expanded shows SEBI + RBI only. Default shows all three. */
  showSecureTag?: boolean;
}

function BankLogo({ source }: { source: { uri: string } }) {
  return (
    <Image
      className="border bg-bg-icon-bg"
      contentFit="contain"
      source={source}
      style={{
        width: 20,
        height: 20,
        borderRadius: 20,
      }}
    />
  );
}

function ComplianceTag({ children }: { children: string }) {
  return (
    <Badge
      className="border-[0.5px] border-brand-accent bg-semantic-succ-bg"
      icon={<Text className="leading-[100%] text-brand-icons">✦</Text>}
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
        'flex w-full flex-row items-center justify-start gap-2',
        className,
      )}
    >
      <View className="relative flex flex-row items-center justify-center -space-x-1">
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
      <View className="flex w-full flex-row flex-wrap items-center justify-start gap-2">
        <ComplianceTag>SEBI compliant</ComplianceTag>
        <ComplianceTag>RBI compliant</ComplianceTag>
        <ComplianceTag>100% secure</ComplianceTag>
      </View>
    </View>
  );
}
