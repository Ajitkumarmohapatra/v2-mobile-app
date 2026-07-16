import {
  useTriggerSipConsentOtpMutation,
  useVerifySipConsentOtpMutation,
} from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useEffect, useState } from 'react';

const RESEND_SECONDS = 30;
export function useSipConsentOtp() {
  const investmentOrderId = useInvestmentOrderFlowStore(
    (s) => s.draft?.investmentOrderId,
  );
  const mobile = useUserStore((s) => s.user?.mobile);
  const trigger = useTriggerSipConsentOtpMutation();
  const verify = useVerifySipConsentOtpMutation();
  const [otp, setOtp] = useState('');
  const [requestId, setRequestId] = useState<string>();
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState(false);

  async function requestOtp(action: 'initial' | 'resend' = 'initial') {
    if (!investmentOrderId) {
      setError('Your investment setup is incomplete.');
      return;
    }
    setError(undefined);
    try {
      const response = await trigger.mutateAsync({
        investmentOrderId,
        payload: { investmentOrderId },
      });
      if (!response.requestId) throw new Error('Missing OTP request ID');
      setRequestId(response.requestId);
      setSeconds(RESEND_SECONDS);
      setOtp('');
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order/:id/consent/otp-trigger',
        flow: 'wealth_sip_consent',
        screen: 'sip_otp',
        action,
        safePayload: { investment_order_id: investmentOrderId },
      });
      setError("We couldn't send the OTP. Please retry.");
    }
  }
  useEffect(() => {
    if (investmentOrderId && !requestId && !trigger.isPending && !error)
      void requestOtp();
    // Trigger exactly once when the persisted order becomes available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investmentOrderId]);
  useEffect(() => {
    if (!requestId || seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [requestId, seconds]);

  async function submit() {
    if (!investmentOrderId || !requestId || otp.length !== 6) return;
    setError(undefined);
    try {
      await verify.mutateAsync({
        investmentOrderId,
        payload: { investmentOrderId, requestId, otpCode: otp },
      });
      setOtp('');
      setRequestId(undefined);
      setSuccess(true);
    } catch (cause) {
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
      setError('The OTP is invalid or expired. Please try again.');
      setOtp('');
    }
  }
  const digits = mobile?.replace(/\D/g, '') ?? '';
  const maskedMobile = digits
    ? `+91 ••••••${digits.slice(-4)}`
    : 'your registered mobile';
  return {
    otp,
    setOtp: (v: string) => setOtp(v.replace(/\D/g, '').slice(0, 6)),
    requestId,
    seconds,
    error,
    success,
    loading: trigger.isPending || verify.isPending,
    canVerify: Boolean(requestId && otp.length === 6 && !verify.isPending),
    submit,
    resend: () => requestOtp('resend'),
    maskedMobile,
  };
}
