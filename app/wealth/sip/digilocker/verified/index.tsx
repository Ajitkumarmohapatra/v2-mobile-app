import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import { fontFamilies } from '@/lib/theme';
import { router, type Href } from 'expo-router';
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
      router.replace('/wealth/sip/invest/confirm' as Href);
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
            <Text className="text-text-primary">Digilocker identity </Text>
            <Text className="text-brand-secondary">verified</Text>
          </Text>
        </View>
      </View>
    </Page>
  );
}
