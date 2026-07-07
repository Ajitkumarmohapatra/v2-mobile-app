import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import MobileInput from './_components/mobile-input';
import MobileOtp from './_components/mobile-otp';
import { OtpSuccessView } from './_components/otp-success-view';

type ScreenType = 'mobile' | 'otp' | 'success';

/** Signup mobile verify — mirrors `mobile-app/app/signup/verify/mobile`. */
export default function SignupVerifyMobileScreen() {
  const [screen, setScreen] = useState<ScreenType>('mobile');
  const [mobile, setMobile] = useState('');

  const handleSendOtp = useCallback((digits: string) => {
    setMobile(digits);
    setScreen('otp');
  }, []);

  const handleVerified = useCallback(() => {
    setScreen('success');
  }, []);

  useEffect(() => {
    if (screen !== 'success') return;

    const timer = setTimeout(() => {
      router.replace({ pathname: '/signup/intent' });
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
      <MobileOtp
        mobile={mobile}
        onChangeNumber={() => setScreen('mobile')}
        onVerified={handleVerified}
      />
    );
  }

  return <MobileInput onSendOtp={handleSendOtp} />;
}
