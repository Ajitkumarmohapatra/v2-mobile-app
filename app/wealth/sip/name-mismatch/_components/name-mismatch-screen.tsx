import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { InputField } from '@/components/ui/input/input-field';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { useSignupDraftStore } from '@/store/onboarding';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useKycPreviewData } from '../../_shared/kyc-preview-data';

const CHECK_TIPS = [
  'Check spelling against the card',
  'Add or drop your middle name',
  'Use full name, not initials',
  'Surname changed after marriage?',
];

const consentClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const valueClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

/** App screen — PAN name mismatch recovery (`4960:22770`). */
export default function NameMismatchScreen() {
  const colors = useThemeColors();
  const preview = useKycPreviewData();
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);

  const [fullName, setFullName] = useState(panDraft?.fullName ?? '');
  const [submitting, setSubmitting] = useState(false);

  const canRetry = fullName.trim().length >= 2 && !submitting;

  const handleTryAgain = async () => {
    if (!canRetry) return;
    setSubmitting(true);
    setPanDetailsDraft({
      pan: panDraft?.pan ?? '',
      fullName: fullName.trim(),
      dob: panDraft?.dob ?? null,
      gender: panDraft?.gender ?? '',
    });
    await new Promise((resolve) => setTimeout(resolve, 500));
    setSubmitting(false);
    router.replace('/wealth/sip/verifying' as Href);
  };

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <View className="w-full gap-space-8">
            <AppButton
              size="large"
              disabled={!canRetry}
              loading={submitting}
              onPress={handleTryAgain}
            >
              Try again
            </AppButton>
            <AppButton
              size="large"
              variant="secondary"
              onPress={() =>
                router.replace('/wealth/sip/confirm-details' as Href)
              }
            >
              Re-enter PAN instead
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
      scroll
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
          <Text className="text-text-primary">Name doesn&apos;t </Text>
          <Text className="text-brand-secondary">match</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Your PAN is valid, but the name doesn&apos;t match the NSDL record
        </Text>
      </View>

      <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <View className="flex-row items-center justify-between">
          <Text className={labelClass}>PAN</Text>
          <Text className={`${valueClass} text-right`}>{preview.pan}</Text>
        </View>
        <View className="h-px w-full bg-border-subtle" />
        <View className="flex-row items-center justify-between">
          <Text className={labelClass}>Date of birth</Text>
          <Text className={`${valueClass} text-right`}>{preview.dob}</Text>
        </View>
      </View>

      <InputField
        hint="As it appears on your PAN card. Mention your middle-name if applies."
        label="Full name"
        required
        value={fullName}
        onChangeValue={setFullName}
      />

      <View className="w-full gap-space-8 rounded-small-card bg-bg-card p-space-16">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          You might want to check
        </Text>
        <View className="gap-space-8">
          {CHECK_TIPS.map((tip) => (
            <View key={tip} className="flex-row">
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-brand-secondary',
                })}
              >
                {'\u2726  '}
              </Text>
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {tip}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </AppPage>
  );
}
