import { useState } from 'react';

import { WithdrawOtpScreen } from './_screens/otp-screen';
import { WithdrawStatusScreen } from './_screens/status-screen';

type WithdrawOtpStep = 'otp' | 'status';

/**
 * Withdraw OTP — one route, state-driven (`4960:26894` → `4960:26806`):
 * - `otp`: redemption OTP entry,
 * - `status`: track-withdrawal confirmation, exits to home.
 */
export default function WithdrawOtpFlowScreen() {
  const [step, setStep] = useState<WithdrawOtpStep>('otp');

  if (step === 'status') return <WithdrawStatusScreen />;
  return <WithdrawOtpScreen onContinue={() => setStep('status')} />;
}
