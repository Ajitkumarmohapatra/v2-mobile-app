import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Text, View } from 'react-native';

import { useKycPreviewData } from '../../_shared/kyc-preview-data';
import { KycRecordPreview } from '../../verifying/_components/kyc-record-preview';

const consentClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

/** App screen — PAN fetched identity confirmation (`4960:22631`). */
export default function ConfirmIdentityScreen() {
  const colors = useThemeColors();
  const preview = useKycPreviewData();

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <View className="w-full gap-space-8">
            <AppButton
              size="large"
              onPress={() =>
                router.replace('/wealth/sip/confirm-details' as Href)
              }
            >
              Yes, that&apos;s me
            </AppButton>
            <AppButton
              size="large"
              variant="secondary"
              onPress={() => router.replace('/signup/details' as Href)}
            >
              That&apos;s not me
            </AppButton>
          </View>
          <View className="flex-row items-center justify-center gap-space-4">
            <Ionicons
              color={colors.brand.secondary}
              name="shield-checkmark"
              size={16}
            />
            <Text className={consentClass}>
              Read-only KYC check · Capline Ventures · ARN 330047
            </Text>
          </View>
        </View>
      }
      header={
        <>
          <PageHeader
            showBack
            title="Verify identity"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </>
      }
      pinFooter
      scroll={false}
    >
      <Stepper currentStep={1} totalSteps={7} />

      <View className="gap-space-8">
        <Text
          style={{
            fontFamily: fontFamilies.denton.medium,
            fontSize: 32,
            lineHeight: 38.4,
          }}
        >
          <Text className="text-text-primary">Is this </Text>
          <Text className="text-brand-secondary">You?</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          We pulled this from your number. Quick check before we move ahead.
        </Text>
      </View>

      <KycRecordPreview
        dob={preview.dob}
        name={preview.name}
        pan={preview.pan}
      />
    </AppPage>
  );
}
