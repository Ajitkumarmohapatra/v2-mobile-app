import {
  prepareSmsRetriever,
  subscribeSmsRetrieverOtp,
} from '@/modules/sms-retriever';
import { useCallback, useEffect, useRef } from 'react';

export interface UseSmsRetrieverOtpParams {
  /**
   * Subscribe while the OTP step can accept a code. Signup keeps this hook
   * mounted across number → OTP, so pass true for the whole flow (or
   * `active` once the number is committed).
   */
  enabled: boolean;
  onOtp: (otp: string) => void;
}

export interface UseSmsRetrieverOtp {
  /**
   * Call immediately before the SMS is requested. Restarts the 5-minute
   * Play window (needed on resend). Never throws.
   */
  startListening: () => Promise<{ started: boolean; appHash: string | null }>;
}

/**
 * Android SMS Retriever → 6-digit OTP callback. iOS/web is a no-op; the
 * existing `oneTimeCode` Autofill still applies there.
 */
export function useSmsRetrieverOtp({
  enabled,
  onOtp,
}: UseSmsRetrieverOtpParams): UseSmsRetrieverOtp {
  const onOtpRef = useRef(onOtp);
  onOtpRef.current = onOtp;

  useEffect(() => {
    if (!enabled) return;
    return subscribeSmsRetrieverOtp((otp) => {
      onOtpRef.current(otp);
    });
  }, [enabled]);

  const startListening = useCallback(() => prepareSmsRetriever(), []);

  return { startListening };
}
