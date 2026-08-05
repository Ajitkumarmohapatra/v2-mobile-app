import { View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Page, PageHeading } from '@/components/ui-v2/page';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';

/** DigiLocker identity verified view (`5723:19953`). */
export function DigilockerVerifiedScreen() {
  return (
    <Page className="bg-bg-page">
      <Stepper
        currentStep={SIP_SETUP_STEP.identityKyc}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="verified"
            leadingText="Digilocker identity"
          />
        </View>
      </View>
    </Page>
  );
}
