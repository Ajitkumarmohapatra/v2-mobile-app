import {
  isOnboardingSessionStale,
  type OnboardingCoordinatorState,
} from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
import { useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useEffect, useRef } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

interface OwnerSession {
  ready: boolean;
  userId: string | undefined;
}

function currentCoordinatorState(): OnboardingCoordinatorState {
  const state = useOnboardingBootstrapStore.getState();
  return {
    ownerUserId: state.ownerUserId,
    ownerGeneration: state.ownerGeneration,
    profile: state.profile,
    lead: state.lead,
    banks: state.banks,
    runtimeOrderEvidence: state.runtimeOrderEvidence,
  };
}

/** Sole owner of authenticated session and native foreground bootstrap events. */
export function OnboardingBootstrapOwner() {
  const authHydrated = useAuthStore((state) => state._hasHydrated);
  const token = useAuthStore((state) => state.token);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const checkpointHydrated = useOnboardingBootstrapStore(
    (state) => state._hasHydrated,
  );
  const sessionRef = useRef<OwnerSession>({ ready: false, userId: undefined });
  sessionRef.current = {
    ready: Boolean(
      authHydrated && token && userHydrated && userId && checkpointHydrated,
    ),
    userId,
  };

  useEffect(() => {
    if (!sessionRef.current.ready || !sessionRef.current.userId) return;
    void bootstrapOnboarding({
      userId: sessionRef.current.userId,
      reason: 'session',
    });
  }, [authHydrated, checkpointHydrated, token, userHydrated, userId]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let previous: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (previous !== 'active' && nextState === 'active') {
        const session = sessionRef.current;
        if (
          session.ready &&
          session.userId &&
          isOnboardingSessionStale(currentCoordinatorState(), session.userId)
        ) {
          void bootstrapOnboarding({
            userId: session.userId,
            reason: 'foreground',
          });
        }
      }
      previous = nextState;
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return null;
}
