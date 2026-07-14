import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Stepper } from '@/components/app/signup/_shared';
import { Page } from '@/components/ui-v2/page';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const valueClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      <Text className={`${valueClass} text-right`}>{value}</Text>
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

          <Text
            className="text-center"
            style={textStyleProps(mobileTextStyles.h1)}
          >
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
