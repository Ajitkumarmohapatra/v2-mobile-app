import { Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageHeading } from '@/components/ui-v2/page';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';

const labelClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

const valueClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-primary';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>
        <Numerals>{label}</Numerals>
      </Text>
      <Text className={`${valueClass} text-right`}>
        <Numerals>{value}</Numerals>
      </Text>
    </View>
  );
}

/** AutoPay mandate success view (`5723:19880`). */
export function MandateSuccessScreen() {
  return (
    <Page className="bg-bg-page">
      <Stepper
        currentStep={SIP_SETUP_STEP.mandate}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="active"
            leadingText="AutoPay is"
          />

          <View className="w-full gap-4 rounded-large-card bg-bg-card p-4">
            <DetailRow label="Mandate limit" value="₹100 / day" />
            <View className="h-px w-full bg-border-subtle" />
            <DetailRow label="₹1 verification" value="Refunded within 2 days" />
          </View>
        </View>
      </View>
    </Page>
  );
}
