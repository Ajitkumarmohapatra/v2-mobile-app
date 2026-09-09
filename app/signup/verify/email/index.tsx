import { EmailVerificationView } from '@/components/app/signup/verify/email/email-verification-screen';
import { EmailOtpErrorScreen } from '@/components/app/signup/verify/email/error-screen';
import { EmailOtpLoadingScreen } from '@/components/app/signup/verify/email/loading-screen';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { VerifiedPage } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useEmailOtp } from '@/hooks/signup/verify/email';

const FLOW = 'signup_email_otp';

/** Signup email verification — thin renderer over the real API flow hook. */
function SignupVerifyEmailFlow() {
  const flow = useEmailOtp();
  // Only while the user is answering. The other three states either resolve
  // themselves, route forward on a timer, or show no Back control — and a
  // hardware Back the header does not offer is worse than none at all.
  const canLeave = flow.step === 'form';
  const { onBack } = useScreenBack(canLeave ? flow.backRoute : null);

  if (flow.step === 'loading') return <EmailOtpLoadingScreen />;
  if (flow.step === 'error') {
    return (
      <EmailOtpErrorScreen
        message={flow.loadError ?? "We couldn't load your email details."}
        retrying={flow.retrying}
        onRetry={() => void flow.retryLoad()}
      />
    );
  }
  if (flow.step === 'success') {
    return (
      <VerifiedPage
        accent="verified"
        description="Just few more taps & you're all set"
        heading="Email address"
        route={flow.successRoute}
        routeSeconds={2000}
      />
    );
  }

  return (
    <EmailVerificationView
      actionError={flow.actionError}
      canSubmit={flow.canSubmit}
      email={flow.email}
      emailError={flow.emailError}
      emailShakeSignal={flow.emailShakeSignal}
      googleAvailable={flow.googleAvailable}
      googleLoading={flow.googleLoading}
      loading={flow.actionLoading}
      otp={flow.otp}
      otpError={flow.otpError}
      otpShakeSignal={flow.otpShakeSignal}
      otpSent={flow.otpSent}
      secondsRemaining={flow.secondsRemaining}
      onEditEmail={flow.editEmail}
      onEmailBlur={flow.markEmailTouched}
      onEmailChange={flow.setEmailValue}
      onOtpChange={flow.setOtpValue}
      onOtpComplete={(code) => void flow.verifyOtpCode(code)}
      onResend={() => void flow.resendOtp()}
      onSubmit={() => void flow.submit()}
      onVerifyWithGoogle={() => void flow.verifyWithGoogle()}
      onBack={onBack}
    />
  );
}

export default function SignupVerifyEmailScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="verify_email">
      <SignupVerifyEmailFlow />
    </ErrorBoundary>
  );
}
