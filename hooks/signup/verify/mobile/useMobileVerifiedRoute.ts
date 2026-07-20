import { useCallback, useEffect, useRef, useState } from 'react';

import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import { getMobileOtpSuccessRoute } from '@/api/services/auth/auth-flow';
import { getUserApi } from '@/api/services/users.service';
import type { User } from '@/api/types/user.types';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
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

  const resolve = useCallback(
    (user: User | null | undefined) => setRoute(getMobileOtpSuccessRoute(user)),
    [],
  );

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
