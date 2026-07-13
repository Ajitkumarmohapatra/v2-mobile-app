import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';

import { PanLoadingSpinner } from './_components/pan-loading-spinner';
import { isPanDetailsFetched, isPanDetailsFetchedButNotVerified } from '../_shared/pre-verification-helpers';

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const FETCHING_MIN_MS = 2500;

/** App screen — Fetching PAN details loading interstitial (`5174:235762`). */
export default function ProcessingScreen() {
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  const preVerificationRef = useRef(preVerification);
  preVerificationRef.current = preVerification;
  const setResultRef = useRef(setPreVerificationResult);
  setResultRef.current = setPreVerificationResult;
  const panNumber = panDraft?.pan?.trim().toUpperCase();

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const minDelay = new Promise((resolve) =>
        setTimeout(resolve, FETCHING_MIN_MS),
      );
      const verification = preVerificationRef.current
        .mutateAsync(panNumber ? { panNumber } : {})
        .then((result) => {
          setResultRef.current(result);
          return result;
        })
        .catch(() => null);

      const [result] = await Promise.all([verification, minDelay]);
      if (cancelled) return;

      // Fetched + fully verified → straight to the success screen.
      if (isPanDetailsFetched(result)) {
        router.replace('/wealth/sip/pan-verified' as Href);
        return;
      }

      // Fetched but a field failed verification → pre-filled review + verify.
      if (isPanDetailsFetchedButNotVerified(result)) {
        router.replace('/wealth/sip/verify-details' as Href);
        return;
      }

      // Nothing came back → manual entry.
      router.replace('/wealth/sip/confirm-details' as Href);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [panNumber]);

  return (
    <Page
      className="bg-bg-page"
      contentClassName="px-space-16"
      scrollable={false}
    >
      <Stepper currentStep={6} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-8">
          <PanLoadingSpinner />

          <Text
            className="text-center"
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
          >
            <Text className="text-text-primary">Fetching your{'\n'}</Text>
            <Text className="text-brand-secondary">PAN details</Text>
          </Text>

          <Text className={`${bodyClass} text-center`}>
            This usually takes a few seconds. Please don&apos;t{'\n'}close this
            screen.
          </Text>
        </View>
      </View>
    </Page>
  );
}
