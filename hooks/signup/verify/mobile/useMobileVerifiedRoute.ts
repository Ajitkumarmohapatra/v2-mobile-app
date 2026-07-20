import { useCallback, useEffect, useRef, useState } from 'react';

import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import { getUserApi } from '@/api/services/users.service';
import type { User } from '@/api/types/user.types';
import { logApiError } from '@/lib/observability';
import { resolveOnboardingRoute } from '@/lib/signup/onboarding-flow';
import { useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useQueryClient } from '@tanstack/react-query';
import type { Href } from 'expo-router';

const FLOW = 'signup_mobile_verify';

export interface UseMobileVerifiedRoute {
  route: Href | null;
}

export function useMobileVerifiedRoute(
  enabled: boolean,
): UseMobileVerifiedRoute {
  const queryClient = useQueryClient();
  const setUser = useUserStore((s) => s.setUser);
  const [route, setRoute] = useState<Href | null>(null);
  const started = useRef(false);

  // Resolve against the whole onboarding chain, not just "has a name". A
  // returning user who verified their mobile but stopped at, say, PAN must
  // land on PAN — the old check sent anyone with a name straight to home,
  // skipping intent, PAN, email and bank setup entirely.
  const resolve = useCallback((user: User | null | undefined) => {
    const draft = useInvestmentOrderFlowStore.getState().draft;
    setRoute(
      resolveOnboardingRoute({
        user: user ?? null,
        productInterest: useOnboardingStore.getState().productInterest,
        hasInvestmentDraft: Boolean(draft && draft.amount > 0),
      }),
    );
  }, []);

  useEffect(() => {
    if (!enabled || started.current) return;
    started.current = true;

    const userId = useUserStore.getState().user?.id;
    if (!userId) {
      resolve(useUserStore.getState().user);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const fresh = await getUserApi(userId);
        if (cancelled) return;
        setUser(fresh);
        queryClient.setQueryData(USERS_QUERY_KEYS.detail(userId), fresh);
        resolve(fresh);
      } catch (err) {
        logApiError(err, {
          api: 'users/detail',
          flow: FLOW,
          screen: 'success',
          action: 'refetch_user',
        });
        if (cancelled) return;
        resolve(useUserStore.getState().user);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, queryClient, resolve, setUser]);

  return { route };
}
