import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { useKycPreviewData } from '../_shared/kyc-preview-data';
import { KycRecordPreview } from './_components/kyc-record-preview';

const VERIFYING_MIN_MS = 2000;

/** App screen — Verifying PAN loading state (`4960:22843`). */
export default function VerifyingPanScreen() {
  const colors = useThemeColors();
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const preview = useKycPreviewData();
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  // Keep the latest mutation/setter without re-running the navigation effect —
  // the mutation object's reference changes on every `isPending` flip.
  const preVerificationRef = useRef(preVerification);
  preVerificationRef.current = preVerification;
  const setResultRef = useRef(setPreVerificationResult);
  setResultRef.current = setPreVerificationResult;
  const panNumber = panDraft?.pan?.trim().toUpperCase();

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const minDelay = new Promise((resolve) =>
        setTimeout(resolve, VERIFYING_MIN_MS),
      );
      const verification = panNumber
        ? preVerificationRef.current
            .mutateAsync({ panNumber })
            .then((result) => {
              setResultRef.current(result);
              return result;
            })
            .catch(() => null)
        : Promise.resolve(null);

      await Promise.all([minDelay, verification]);
      if (!cancelled) {
        router.replace('/wealth/sip/confirm-identity' as Href);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [panNumber]);

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="flex-row items-center justify-center gap-space-4">
          <Ionicons
            color={colors.brand.secondary}
            name="shield-checkmark"
            size={16}
          />
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            Read-only KYC check · Capline Ventures · ARN 330047
          </Text>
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
          <Text className="text-text-primary">Verifying your </Text>
          <Text className="text-brand-secondary">PAN...</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Fetching your KYC details using {preview.phone}
        </Text>
      </View>

      <View className="relative w-full overflow-hidden rounded-small-card">
        <KycRecordPreview
          dob={preview.dob}
          name={preview.name}
          pan={preview.pan}
        />
        <BlurView
          experimentalBlurMethod="dimezisBlurView"
          intensity={Platform.OS === 'ios' ? 10 : 24}
          style={StyleSheet.absoluteFill}
          tint="light"
        />
      </View>
    </AppPage>
  );
}
