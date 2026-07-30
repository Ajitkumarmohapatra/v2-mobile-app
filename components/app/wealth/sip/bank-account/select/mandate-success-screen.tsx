import { Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page } from '@/components/ui-v2/page';

const labelClass =
  'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary';

const valueClass =
  'font-helvetica text-mobile-body-text leading-[14px] text-text-primary';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>
        <Numerals>{label}</Numerals>
      </Text>
      <Text className={`${valueClass} text-right`}>
        <Numerals>{value}</Numerals>
      </Text>
    </View>
  );
}

/** AutoPay mandate success view (`5723:19880`). */
export function MandateSuccessScreen() {
  return (
    <Page className="bg-bg-page" scrollable={false}>
      <Stepper currentStep={4} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
            <Text className="text-text-primary">AutoPay is </Text>
            <Text className="text-brand-secondary">active</Text>
          </Text>

          <View className="w-full gap-space-16 rounded-large-card bg-bg-card p-space-16">
            <DetailRow label="Mandate limit" value="₹100 / day" />
            <View className="h-px w-full bg-border-subtle" />
            <DetailRow label="₹1 verification" value="Refunded within 2 days" />
          </View>
        </View>
      </View>
    </Page>
  );
}
