import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { applyLead } from '@/api/queries/lead/lead-cache';
import { LEAD_QUERY_KEYS } from '@/api/queries/lead/lead-query-keys';
import {
  applyUserPatch,
  USERS_QUERY_KEYS,
} from '@/api/queries/user/useUsersQueries';
import { verifyOtpApi } from '@/api/services/auth';
import type { OtpVerifyPayload } from '@/api/types/auth.types';
import type { LeadResponse } from '@/api/types/lead.types';
import {
  commitAuthenticatedMobileOtpSession,
  commitGuardedVerifiedEmail,
  isAuthenticatedMobileOtpResponseValid,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { useAuthStore } from '@/store/auth';
import { useLeadStore, useOnboardingBootstrapStore } from '@/store/onboarding';
import { clearAllStores } from '@/store/reset-stores';
import { useUserStore } from '@/store/user';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { User } from '../../types/user.types';

const normalizedIdentifier = (
  channel: 'email' | 'mobile' | null,
  value: string | null,
): string =>
  channel === 'mobile'
    ? (value?.replace(/\D/g, '') ?? '')
    : (value?.trim().toLowerCase() ?? '');

const isOwnerCurrent = (guard: OnboardingOwnerGuard): boolean => {
  const current = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  return Boolean(
    current &&
    current.ownerUserId === guard.ownerUserId &&
    current.ownerGeneration === guard.ownerGeneration,
  );
};

export const useVerifyOtp = () => {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const setAuthUser = useAuthStore((s) => s.setUser);
  const clearOtpRequest = useAuthStore((s) => s.clearOtpRequest);
  const setUser = useUserStore((s) => s.setUser);
  const mergeUser = useUserStore((s) => s.mergeUser);

  return useMutation({
    mutationFn: async (variables: OtpVerifyPayload) => {
      const response = await verifyOtpApi(variables);
      if (
        variables.generateAuth &&
        variables.channel === 'mobile' &&
        !isAuthenticatedMobileOtpResponseValid(variables, response)
      ) {
        throw new Error('Authenticated OTP response was incomplete');
      }
      return response;
    },
    onMutate: async (variables) => {
      const otpRequest = { ...useAuthStore.getState().otpRequest };
      const lead = useLeadStore.getState().currentLead;
      const queryState = lead
        ? queryClient.getQueryState<LeadResponse>(
            LEAD_QUERY_KEYS.detail(lead.id),
          )
        : undefined;
      const cachedLead = lead
        ? queryClient.getQueryData<LeadResponse>(
            LEAD_QUERY_KEYS.detail(lead.id),
          )
        : undefined;
      const ownerGuard = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      if (variables.channel === 'email' && ownerGuard) {
        await queryClient.cancelQueries({
          queryKey: USERS_QUERY_KEYS.detail(ownerGuard.ownerUserId),
          exact: true,
        });
        if (!isOwnerCurrent(ownerGuard)) {
          throw new Error('Onboarding owner was superseded');
        }
      }
      return {
        otpRequest,
        ownerGuard,
        preOtpLeadEvidence:
          lead && cachedLead?.id === lead.id && queryState
            ? {
                lead: cachedLead,
                dataUpdatedAt: queryState.dataUpdatedAt,
                queryOwned: true,
              }
            : undefined,
        requestedIdentifier: variables.identifier.trim(),
      };
    },
    onSuccess: async (data, variables, context) => {
      const isOtpRequestCurrent = () => {
        const current = useAuthStore.getState().otpRequest;
        return Boolean(
          context &&
          current.requestId === context.otpRequest.requestId &&
          current.requestId === variables.requestId &&
          current.channel === context.otpRequest.channel &&
          current.channel === variables.channel &&
          normalizedIdentifier(current.channel, current.identifier) ===
            normalizedIdentifier(variables.channel, variables.identifier),
        );
      };
      if (variables.generateAuth && variables.channel === 'mobile') {
        const accepted = commitAuthenticatedMobileOtpSession(
          {
            variables,
            otpRequest: context?.otpRequest ?? {
              requestId: null,
              identifier: null,
              channel: null,
            },
            response: data,
            preOtpLeadEvidence: context?.preOtpLeadEvidence,
            currentCheckpointOwnerUserId:
              useOnboardingBootstrapStore.getState().ownerUserId ?? undefined,
            currentStoredUserId: useUserStore.getState().user?.id ?? undefined,
          },
          {
            isOtpRequestCurrent,
            cleanupPreviousOwner: clearAllStores,
            claimOwner: (userId) => {
              useOnboardingBootstrapStore.getState().claimOwner(userId);
              return useOnboardingBootstrapStore.getState().captureOwnerGuard();
            },
            setAuthUser,
            setUser: (user, options) => {
              if (options.preserveExisting) mergeUser(user);
              else setUser(user as User);
            },
            seedOtpFacts: (guard, facts) =>
              useOnboardingBootstrapStore.getState().seedOtpFacts(guard, facts),
            bindLead: (guard, lead) => {
              const accepted = useOnboardingBootstrapStore
                .getState()
                .applyLeadMutation(guard, lead);
              if (!accepted || !isOwnerCurrent(guard)) return false;
              applyLead(queryClient, lead);
              return true;
            },
            setSession,
            clearOtpRequest,
          },
        );
        if (!accepted) throw new Error('OTP request was superseded');
      } else if (variables.channel === 'email') {
        const guard = context?.ownerGuard;
        const userId = guard?.ownerUserId ?? '';
        if (!isOtpRequestCurrent() || !guard) {
          throw new Error('OTP request was superseded');
        }
        const accepted = commitGuardedVerifiedEmail(
          {
            guard,
            userId,
            email: context.requestedIdentifier,
          },
          {
            isOwnerCurrent,
            markCheckpointVerified: (owner) =>
              useOnboardingBootstrapStore.getState().markEmailVerified(owner),
            getExactQuery: (id) =>
              queryClient.getQueryData<User>(USERS_QUERY_KEYS.detail(id)),
            // A verified email is a patch to the profile, not a new one, so it
            // goes through the patch seam — which writes the query cache and
            // the persisted store together.
            setExactQuery: (id, user) => {
              applyUserPatch(queryClient, id, user);
            },
            mergeUser,
          },
        );
        if (!accepted) throw new Error('Email verification was superseded');
        clearOtpRequest();
      }
      const params = {
        is_email: variables.channel === 'email',
        generate_auth: variables.generateAuth,
      };
      // `OTP_VERIFIED` deleted: the SIP-consent flow fired the same bare name,
      // so its volume was signup + consent summed and usable as neither funnel.
      // `AUTH_OTP_VERIFIED` says which flow this is.
      logAnalyticsEvent(ANALYTICS_EVENT_NAMES.AUTH_OTP_VERIFIED, params);
      if (variables.generateAuth && data.token) {
        logAnalyticsEvent(ANALYTICS_EVENT_NAMES.AUTH_LOGIN_COMPLETED, {
          is_email: variables.channel === 'email',
        });
      }
    },
    onError: (_error, variables) => {
      // Structured `api_error` logging lives in the flow hooks (useOtpVerify)
      // where screen/action context is available; this is the funnel event.
      const params = {
        is_email: variables.channel === 'email',
        generate_auth: variables.generateAuth,
      };
      logAnalyticsEvent(
        ANALYTICS_EVENT_NAMES.AUTH_OTP_VERIFICATION_FAILED,
        params,
      );
    },
  });
};
