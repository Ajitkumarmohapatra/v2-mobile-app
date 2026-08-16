import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import { verifyEmailWithGoogleApi } from '@/api/services/auth';
import type { VerifyEmailWithGooglePayload } from '@/api/types/auth.types';
import type { OnboardingOwnerGuard } from '@/lib/signup/onboarding-bootstrap';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useMutation, useQueryClient } from '@tanstack/react-query';

interface GuardedGoogleEmailVerification {
  payload: VerifyEmailWithGooglePayload;
  guard: OnboardingOwnerGuard;
  userId: string;
}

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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: GuardedGoogleEmailVerification) =>
      verifyEmailWithGoogleApi(variables.payload),
    onMutate: async (variables) => {
      const guard = variables.guard;
      const userId = variables.userId;
      const current = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      const currentUserId = useUserStore.getState().user?.id;
      if (
        guard.ownerUserId !== userId ||
        currentUserId !== userId ||
        current?.ownerUserId !== guard.ownerUserId ||
        current.ownerGeneration !== guard.ownerGeneration
      ) {
        throw new Error('Onboarding owner was superseded');
      }
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.detail(guard.ownerUserId),
        exact: true,
      });
      const afterCancellation = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      if (
        useUserStore.getState().user?.id !== userId ||
        afterCancellation?.ownerUserId !== guard.ownerUserId ||
        afterCancellation.ownerGeneration !== guard.ownerGeneration
      ) {
        throw new Error('Onboarding owner was superseded');
      }
      return { guard };
    },
    onSuccess: (_result, _variables, context) => {
      const current = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      if (
        !context?.guard ||
        current?.ownerUserId !== context.guard.ownerUserId ||
        current.ownerGeneration !== context.guard.ownerGeneration
      ) {
        throw new Error('Onboarding owner was superseded');
      }
    },
  });
}
