import { WithdrawOtpScreen } from '@/components/app/wealth/withdraw/consent/otp-screen';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';

export default function WithdrawOtpFlowScreen() {
  return (
    <ErrorBoundary flow="wealth_withdraw" screen="otp">
      <WithdrawOtpScreen />
    </ErrorBoundary>
  );
}
