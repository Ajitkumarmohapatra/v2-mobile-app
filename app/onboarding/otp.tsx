import { BmNavHeader } from '@/components/ui/BmNavHeader';
import { OtpInput } from '@/components/ui/OtpInput';
import { ResendOtp } from '@/components/ui/ResendOtp';
import { Stepper } from '@/components/ui/Stepper';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Placeholder for BM Design Mobile OTP — wired from Enter Mobile. */
export default function MobileOtpScreen() {
  const insets = useSafeAreaInsets();
  const { mobile } = useLocalSearchParams<{ mobile?: string }>();
  const [otp, setOtp] = useState('');

  return (
    <View
      className="flex-1 bg-bg-page"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <BmNavHeader showBack onBackPress={() => router.back()} onHelpPress={() => {}} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-space-24 px-space-16 pb-space-24"
        keyboardShouldPersistTaps="handled"
      >
        <Stepper currentStep={2} />
        <Text
          className={textStyleClassName(mobileTextStyles.h2, {
            colorClass: 'text-text-heading',
          })}
        >
          Verify your number
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          Enter the OTP sent to +91 {mobile ?? '••••••••••'}
        </Text>
        <OtpInput value={otp} onChangeValue={setOtp} />
        <ResendOtp secondsRemaining={28} onResend={() => {}} />
      </ScrollView>
    </View>
  );
}
