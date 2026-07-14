import { ROUTES } from '@/lib/routes';
import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import { mobileTextStyles, textStyleProps } from '@/lib/theme';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/app/signup/pan/_components/pan-verified-badge';

const SUCCESS_MIN_MS = 2500;

/**
 * App screen — DigiLocker identity verified (`5723:19953`).
 * Shown after DigiLocker redirect completes. Auto-continues to SIP create.
 */
export default function DigilockerVerifiedScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace(ROUTES.investConfirm);
    }, SUCCESS_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page
      className="bg-bg-page"
      scrollable={false}
    >
      <Stepper currentStep={7} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text
            className="text-center"
            style={textStyleProps(mobileTextStyles.h1)}
          >
            <Text className="text-text-primary">Digilocker identity </Text>
            <Text className="text-brand-secondary">verified</Text>
          </Text>
        </View>
      </View>
    </Page>
  );
}
