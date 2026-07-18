import {
  useTriggerSipConsentOtpMutation,
  useVerifySipConsentOtpMutation,
} from '@/api/queries/wealth/useWealthQueries';
import { otpErrorCopy } from '@/lib/auth/otp-errors';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useCallback, useEffect, useState } from 'react';

const RESEND_SECONDS = 30;
const OTP_LENGTH = 6;

/** Backend rejects a re-trigger once consent is done — treat that as success. */
function isAlreadyVerified(error: unknown): boolean {
  return (
    error instanceof Error && /already verified/i.test(error.message ?? '')
  );
}

export function useSipConsentOtp() {
  const investmentOrderId = useInvestmentOrderFlowStore(
    (s) => s.draft?.investmentOrderId,
  );
  const mobile = useUserStore((s) => s.user?.mobile);
  const trigger = useTriggerSipConsentOtpMutation();
  const verify = useVerifySipConsentOtpMutation();
  const [otp, setOtpState] = useState('');
  const [requestId, setRequestId] = useState<string>();
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState(false);

  const requestOtp = useCallback(
    async (action: 'initial' | 'resend' = 'initial') => {
      if (!investmentOrderId) {
        setError(
          'Your investment setup is incomplete. Please restart SIP setup.',
        );
        return;
      }
      setError(undefined);
      try {
        const response = await trigger.mutateAsync({
          investmentOrderId,
          payload: { investmentOrderId },
        });
        if (!response.requestId) throw new Error('OTP request ID was missing');
        setRequestId(response.requestId);
        setSeconds(RESEND_SECONDS);
        setOtpState('');
      } catch (cause) {
        // The order was already consented (e.g. revisiting the screen) — skip.
        if (isAlreadyVerified(cause)) {
          setSuccess(true);
          return;
        }
        logApiError(cause, {
          api: 'wealth/investment-order/:id/consent/otp-trigger',
          flow: 'wealth_sip_consent',
          screen: 'sip_otp',
          action,
          safePayload: { investment_order_id: investmentOrderId },
        });
        setError(
          otpErrorCopy(cause, "We couldn't send the OTP. Please retry."),
        );
      }
    },
    [investmentOrderId, trigger],
  );

  // Trigger exactly once when the persisted order becomes available.
  useEffect(() => {
    if (investmentOrderId && !requestId && !trigger.isPending && !error) {
      void requestOtp();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investmentOrderId]);

  useEffect(() => {
    if (!requestId || seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [requestId, seconds]);

  const submit = useCallback(async () => {
    if (!investmentOrderId || !requestId || otp.length !== OTP_LENGTH) return;
    setError(undefined);
    try {
      await verify.mutateAsync({
        investmentOrderId,
        payload: { investmentOrderId, requestId, otpCode: otp },
      });
      setOtpState('');
      setRequestId(undefined);
      setSuccess(true);
    } catch (cause) {
      if (isAlreadyVerified(cause)) {
        setSuccess(true);
        return;
      }
      logApiError(cause, {
        api: 'wealth/investment-order/:id/consent/verify',
        flow: 'wealth_sip_consent',
        screen: 'sip_otp',
        action: 'verify',
        safePayload: {
          investment_order_id: investmentOrderId,
          request_id_present: true,
        },
      });
      // Map the backend OTP code (INVALID_OTP, OTP_EXPIRED, max-attempts, …).
      setError(otpErrorCopy(cause));
      setOtpState('');
    }
  }, [investmentOrderId, otp, requestId, verify]);

  const resend = useCallback(() => {
    // Respect the cooldown so we don't hit the backend OTP rate limit.
    if (seconds > 0 || trigger.isPending) return;
    void requestOtp('resend');
  }, [requestOtp, seconds, trigger.isPending]);

  const digits = mobile?.replace(/\D/g, '') ?? '';
  const maskedMobile = digits
    ? `+91 ••••••${digits.slice(-4)}`
    : 'your registered mobile';

  return {
    otp,
    setOtp: (v: string) =>
      setOtpState(v.replace(/\D/g, '').slice(0, OTP_LENGTH)),
    requestId,
    seconds,
    error,
    success,
    loading: trigger.isPending || verify.isPending,
    canVerify: Boolean(
      requestId && otp.length === OTP_LENGTH && !verify.isPending,
    ),
    submit,
    resend,
    maskedMobile,
  };
}
