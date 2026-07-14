/** Dev-only OTP for onboarding flows until auth API is wired. */
export const MOCK_OTP = '123456';

const OTP_LENGTH = MOCK_OTP.length;

/** Use mock OTP in dev unless `EXPO_PUBLIC_USE_MOCK_AUTH=false`. */
export function isMockAuthEnabled(): boolean {
  return process.env.EXPO_PUBLIC_USE_MOCK_AUTH !== 'false';
}

export type MockOtpResult = 'valid' | 'incorrect' | 'expired';

export function verifyMockOtp(
  code: string,
  options?: { expired?: boolean },
): MockOtpResult {
  if (options?.expired) return 'expired';
  if (code.length !== OTP_LENGTH) return 'incorrect';
  return code === MOCK_OTP ? 'valid' : 'incorrect';
}
