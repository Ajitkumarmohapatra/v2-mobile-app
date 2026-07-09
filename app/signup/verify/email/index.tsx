import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import EmailInput from './_components/email-input';
import EmailOtp from './_components/email-otp';
import { OtpSuccessView } from '../mobile/_components/otp-success-view';

type ScreenType = 'email' | 'otp' | 'success';

/** Signup email verify — mirrors `mobile-app/app/signup/verify/email`. */
export default function SignupVerifyEmailScreen() {
  const [screen, setScreen] = useState<ScreenType>('email');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSendOtp = useCallback(async (value: string) => {
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setEmail(value);
    setScreen('otp');
    setIsLoading(false);
  }, []);

  const handleVerified = useCallback(() => {
    setScreen('success');
  }, []);

  useEffect(() => {
    if (screen !== 'success') return;
    const timer = setTimeout(() => {
      router.replace('/signup/details' as Href);
    }, 2000);
    return () => clearTimeout(timer);
  }, [screen]);

  if (screen === 'success') {
    return (
      <View className="mx-auto w-full max-w-[390px] flex-1 bg-text-on-accent">
        <OtpSuccessView />
      </View>
    );
  }

  if (screen === 'otp') {
    return (
      <EmailOtp
        email={email}
        onChangeEmail={() => setScreen('email')}
        onVerified={handleVerified}
      />
    );
  }

  return (
    <EmailInput
      initialEmail={email}
      isLoading={isLoading}
      onSendOtp={handleSendOtp}
    />
  );
}
