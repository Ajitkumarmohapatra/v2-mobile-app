import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useState } from 'react';

import { WithdrawOtpScreen } from '@/components/app/wealth/withdraw/consent/otp-screen';
import { WithdrawStatusScreen } from '@/components/app/wealth/withdraw/consent/status-screen';

type WithdrawOtpStep = 'otp' | 'status';

/**
 * Withdraw OTP — one route, state-driven (`4960:26894` → `4960:26806`):
 * - `otp`: redemption OTP entry,
 * - `status`: track-withdrawal confirmation, exits to home.
 */
function WithdrawOtpFlow() {
  const [step, setStep] = useState<WithdrawOtpStep>('otp');

  if (step === 'status') return <WithdrawStatusScreen />;
  return <WithdrawOtpScreen onContinue={() => setStep('status')} />;
}

export default function WithdrawOtpFlowScreen() {
  return (
    <ErrorBoundary flow="wealth_withdraw" screen="otp">
      <WithdrawOtpFlow />
    </ErrorBoundary>
  );
}
