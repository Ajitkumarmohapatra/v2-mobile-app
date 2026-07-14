import { useMemo, useState } from 'react';

import { InvestmentOtpScreen } from './_screens/otp-screen';
import { InvestmentSuccessScreen } from './_screens/success-screen';

const OTP_LENGTH = 6;

type ConfirmStep = 'otp' | 'success';

/**
 * Confirm investment — one route, state-driven
 * (`5723:20013` → `5723:20336`):
 * - `otp`: SIP consent OTP entry,
 * - `success`: investment live, exits to home.
 *
 * Screens render in `_screens/`; this file owns the step state.
 */
export default function ConfirmInvestmentScreen() {
  const [step, setStep] = useState<ConfirmStep>('otp');
  const [otp, setOtp] = useState('');

  const canVerify = useMemo(() => otp.length === OTP_LENGTH, [otp]);

  const handleVerify = () => {
    if (!canVerify) return;
    // TODO: wire SIP consent OTP verification API.
    setStep('success');
  };

  if (step === 'success') return <InvestmentSuccessScreen />;

  return (
    <InvestmentOtpScreen
      canVerify={canVerify}
      otp={otp}
      onOtpChange={setOtp}
      onVerify={handleVerify}
    />
  );
}
