import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Text, View } from 'react-native';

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
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-highlighted-text',
        })}
      >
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
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              {step.title}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {step.description}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
