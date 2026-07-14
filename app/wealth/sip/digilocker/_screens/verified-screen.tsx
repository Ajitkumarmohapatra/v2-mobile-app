import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Stepper } from '@/components/app/signup/_shared';
import { Page } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleProps } from '@/lib/theme';

/** DigiLocker identity verified view (`5723:19953`). */
export function DigilockerVerifiedScreen() {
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
            <Text className="text-text-primary">Digilocker identity </Text>
            <Text className="text-brand-secondary">verified</Text>
          </Text>
        </View>
      </View>
    </Page>
  );
}
