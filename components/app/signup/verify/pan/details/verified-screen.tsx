import type { Href } from 'expo-router';
import { Text, View } from 'react-native';

import { VerifiedPage } from '@/components/ui-v2/page';

import { useKycPreviewData } from '@/lib/kyc/kyc-preview-data';

const labelClass =
  'font-helvetica text-mobile-body-text leading-[125%] text-text-secondary';

/** PAN and date of birth are both figures, so the value column is mono. */
const valueClass =
  'font-mono text-mobile-body-text leading-[125%] text-text-primary';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      <Text className={`${valueClass} text-right`}>{value}</Text>
    </View>
  );
}

/** PAN verified success view (`5674:21781`). */
export function PanVerifiedScreen({ route }: { route: Href }) {
  const preview = useKycPreviewData();

  return (
    <VerifiedPage
      heading="PAN"
      accent="Verified"
      description="Your PAN details have been verified"
      routeSeconds={3000}
      route={route}
      container={
        <View className="w-full gap-4 rounded-small-card bg-bg-card p-4">
          <DetailRow label="Name" value={preview.name} />
          <View className="h-px w-full bg-border-subtle" />
          <DetailRow label="PAN" value={preview.pan} />
          <View className="h-px w-full bg-border-subtle" />
          <DetailRow label="Date of birth" value={preview.dob} />
        </View>
      }
    />
  );
}
