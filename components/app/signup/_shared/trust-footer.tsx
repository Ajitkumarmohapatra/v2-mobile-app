import { Badge } from '@/components/ui-v2/badge';
import { Numerals } from '@/components/ui-v2/numerals';
import { AmcLogo, amcLogoSource } from '@/lib/assets';
import { logWarn } from '@/lib/observability';
import { cn } from '@/lib/utils';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

// Fund houses, not banks — this footer vouches for who manages the money.
const ICICI = amcLogoSource(AmcLogo.Icici);
const SBI = amcLogoSource(AmcLogo.Sbi);
const AXIS = amcLogoSource(AmcLogo.Axis);

function AmcLogoMark({ source }: { source: { uri: string } }) {
  return (
    <View className="overflow-hidden rounded-full border border-brand-secondary bg-neutrals-white p-1">
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={source}
        style={{ width: 16, height: 16, borderRadius: 100 }}
        onError={({ error }) =>
          logWarn('AMC logo failed to load', source.uri, error)
        }
      />
    </View>
  );
}

function ComplianceTag({ children }: { children: string }) {
  return (
    <Badge
      className="gap-0 border-[0.5px] border-brand-accent bg-semantic-succ-bg px-2 py-1"
      shape="pill"
      size="xs"
      variant="custom"
    >
      <Text className="font-mulish-bold text-mobile-chip-text leading-[100%] text-text-primary">
        <Numerals className="font-mulish-bold">{children}</Numerals>
      </Text>
    </Badge>
  );
}

/** Enter Mobile / OTP footer — partner logos + SEBI/RBI compliance tags. */
export function TrustFooter() {
  return (
    <View
      className={cn(
        'relative flex w-full flex-row items-center justify-start gap-3',
      )}
    >
      <View className="relative flex shrink-0 flex-row items-center justify-center">
        <View className="z-[1] -mr-1.5">
          <AmcLogoMark source={ICICI} />
        </View>
        <View className="z-[2] -mr-1.5">
          <AmcLogoMark source={SBI} />
        </View>
        <View className="z-[3] -mr-1.5">
          <AmcLogoMark source={AXIS} />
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
