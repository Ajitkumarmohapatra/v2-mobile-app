import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { OtpSuccessView } from '@/components/signup/verify/mobile/_components';

import MobileInput from './_components/mobile-input';
import MobileOtp from './_components/mobile-otp';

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
    return <OtpSuccessView />;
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
