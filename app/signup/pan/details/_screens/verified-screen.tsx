import { Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { Page } from '@/components/ui-v2/page';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';

import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { useKycPreviewData } from '../../_shared/kyc-preview-data';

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

/** PAN verified success view (`5674:21781`). */
export function PanVerifiedScreen() {
  const preview = useKycPreviewData();

  return (
    <Page className="bg-bg-page" scrollable={false}>
      <Stepper currentStep={7} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text
            className="text-center"
            style={textStyleProps(mobileTextStyles.h1)}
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
