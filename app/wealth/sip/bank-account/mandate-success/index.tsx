import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/app/signup/pan/_components/pan-verified-badge';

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

const SUCCESS_MIN_MS = 2500;

/** App screen — AutoPay mandate success (`5723:19880`). Auto-continues to additional details. */
export default function MandateSuccessScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/wealth/sip/additional-details' as Href);
    }, SUCCESS_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page
      className="bg-bg-page"
      contentClassName="px-space-16"
      scrollable={false}
    >
      <Stepper currentStep={4} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text
            className="text-center"
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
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
