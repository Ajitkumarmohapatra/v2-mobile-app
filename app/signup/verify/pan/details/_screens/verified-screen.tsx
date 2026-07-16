import { Text, View } from 'react-native';

import { VerifiedPage } from '@/components/ui-v2/page';
import { ROUTES, verifyEmailRoute } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

import { useKycPreviewData } from '@/lib/kyc/kyc-preview-data';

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
    <VerifiedPage
      heading="PAN"
      accent="Verified"
      description="Your PAN details have been verified"
      routeSeconds={3000}
      route={verifyEmailRoute({ redirect: ROUTES.bankAccountAdd })}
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
