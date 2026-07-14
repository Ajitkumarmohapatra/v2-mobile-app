import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { cn } from '@/lib/utils';

const AMC_BASE = 'https://assets.blinkmoney.in/mobile-app/images/amc';
const ICICI = { uri: `${AMC_BASE}/icici_blinkmoney.png` };
const SBI = { uri: `${AMC_BASE}/sbi_blinkmoney.png` };
const AXIS = { uri: `${AMC_BASE}/axis_blinkmoney.png` };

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
      className="gap-0 border-[0.5px] px-0 border-brand-accent bg-semantic-succ-bg"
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
export function TrustFooter() {
  return (
    <View
      className={cn(
        'relative flex w-full flex-row items-center justify-start gap-2',
      )}
    >
      <View className="relative flex w-fit flex-row items-center justify-center -space-x-1">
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
      <View className="flex w-fit flex-row flex-wrap items-center justify-start gap-1">
        <ComplianceTag>SEBI compliant</ComplianceTag>
        <ComplianceTag>RBI compliant</ComplianceTag>
        <ComplianceTag>100% secure</ComplianceTag>
      </View>
    </View>
  );
}
