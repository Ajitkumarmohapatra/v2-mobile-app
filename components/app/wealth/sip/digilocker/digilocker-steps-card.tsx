import { Text, View } from 'react-native';

import { Numerals } from '@/components/ui-v2/numerals';

const STEPS = [
  {
    title: 'Sign in to DigiLocker',
    description: 'With your Aadhaar number and 6-digit security PIN',
  },
  {
    title: 'Approve with OTP',
    description: 'Sent to your Aadhaar-linked mobile number',
  },
  {
    title: 'We fetch your KYC',
    description: 'Name, date of birth and address - automatically',
  },
] as const;

function StepNumber({ value }: { value: number }) {
  return (
    <View className="h-6 w-6 items-center justify-center rounded-2xl border border-brand-decorative bg-bg-chip">
      <Text className="font-mono text-mobile-body-text leading-[14px] text-text-highlighted-text">
        {value}
      </Text>
    </View>
  );
}

function StepConnector() {
  return <View className="my-0 h-6 w-px self-center bg-brand-decorative" />;
}

/** Three-step DigiLocker timeline card (`4960:25951`). */
export function DigilockerStepsCard() {
  return (
    <View className="w-full rounded-small-card border border-border bg-bg-card px-space-16 py-space-24">
      {STEPS.map((step, index) => (
        <View key={step.title} className="w-full flex-row gap-space-8">
          <View className="w-[29px] items-center">
            <StepNumber value={index + 1} />
            {index < STEPS.length - 1 ? <StepConnector /> : null}
          </View>
          <View
            className="min-w-0 flex-1 justify-center"
            style={{ paddingBottom: index < STEPS.length - 1 ? 24 : 0 }}
          >
            <Text className="font-helvetica text-mobile-body-text leading-[14px] text-text-primary">
              {step.title}
            </Text>
            <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-text-secondary">
              <Numerals>{step.description}</Numerals>
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
