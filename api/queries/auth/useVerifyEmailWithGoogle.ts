import { verifyEmailWithGoogleApi } from '@/api/services/auth';
import { useMutation } from '@tanstack/react-query';

/**
 * Sends the Google ID token to core-server, which verifies it and applies the
 * result to the authenticated user.
 *
 * No session handling here on purpose: unlike `useVerifyOtp`, this endpoint
 * never returns tokens and must never touch the auth store. Analytics stay in
 * the flow hook, where screen context is available — and the ID token is never
 * passed to any logger or analytics call.
 */
export function useVerifyEmailWithGoogle() {
  return useMutation({ mutationFn: verifyEmailWithGoogleApi });
}
