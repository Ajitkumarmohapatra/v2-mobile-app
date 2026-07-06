import { OTP_LENGTH } from '@/components/ui/OtpInput';

/** Dev-only OTP for onboarding flows until auth API is wired. */
export const MOCK_OTP = '123456';

export type MockOtpResult = 'valid' | 'incorrect' | 'expired';

export function verifyMockOtp(
  code: string,
  options?: { expired?: boolean },
): MockOtpResult {
  if (options?.expired) return 'expired';
  if (code.length !== OTP_LENGTH) return 'incorrect';
  return code === MOCK_OTP ? 'valid' : 'incorrect';
}
