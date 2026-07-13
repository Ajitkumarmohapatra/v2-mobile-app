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

import { useKycPreviewData } from '../_shared/kyc-preview-data';
import { PanVerifiedBadge } from '../_components/pan-verified-badge';

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const valueClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

const SUCCESS_MIN_MS = 2500;

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      <Text className={`${valueClass} text-right`}>{value}</Text>
    </View>
  );
}

/** Signup screen — PAN verified success (`5674:21781`). Auto-continues to email. */
export default function PanVerifiedScreen() {
  const preview = useKycPreviewData();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace(
        '/signup/verify/email?redirect=/wealth/sip/bank-account/add' as Href,
      );
    }, SUCCESS_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page
      className="bg-bg-page"
      contentClassName="px-space-16"
      scrollable={false}
    >
      <Stepper currentStep={7} totalSteps={7} />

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
            <Text className="text-text-primary">PAN </Text>
            <Text className="text-brand-secondary">verified</Text>
          </Text>

          <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
            <DetailRow label="Name" value={preview.name} />
            <View className="h-px w-full bg-border-subtle" />
            <DetailRow label="PAN" value={preview.pan} />
            <View className="h-px w-full bg-border-subtle" />
            <DetailRow label="Date of birth" value={preview.dob} />
          </View>
        </View>
      </View>
    </Page>
  );
}
