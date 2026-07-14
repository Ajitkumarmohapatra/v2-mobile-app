import { panDetailsRoute } from '@/lib/routes';
import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import { mobileTextStyles, textStyleClassName, textStyleProps } from '@/lib/theme';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';

import {
  isPanDetailsFetched,
  isPanDetailsFetchedButNotVerified,
} from '@/lib/kyc';
import { PanLoadingSpinner } from '../_components/pan-loading-spinner';

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const FETCHING_MIN_MS = 2500;

/** Signup screen — Fetching PAN details loading interstitial (`5174:235762`). */
export default function PanProcessingScreen() {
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

      // Details came back — verified, or with a fixable mismatch → the single
      // "Confirm your details" screen, then straight to verified on submit.
      if (
        isPanDetailsFetched(result) ||
        isPanDetailsFetchedButNotVerified(result)
      ) {
        router.replace(
          panDetailsRoute({ state: 'verify', next: 'verified' }),
        );
        return;
      }

      // Nothing came back → the single "Enter manually" screen instead.
      router.replace(panDetailsRoute({ state: 'manual', next: 'verified' }));
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [panNumber]);

  return (
    <Page
      className="bg-bg-page"
      scrollable={false}
    >
      <Stepper currentStep={6} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-8">
          <PanLoadingSpinner />

          <Text
            className="text-center"
            style={textStyleProps(mobileTextStyles.h1)}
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
