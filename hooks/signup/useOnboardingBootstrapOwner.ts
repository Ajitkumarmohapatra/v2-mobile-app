import {
  isOnboardingSessionStale,
  type OnboardingCoordinatorState,
} from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
import { useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useEffect, useEffectEvent } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

function currentCoordinatorState(): OnboardingCoordinatorState {
  const state = useOnboardingBootstrapStore.getState();
  return {
    ownerUserId: state.ownerUserId,
    ownerGeneration: state.ownerGeneration,
    profile: state.profile,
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
  const ready = Boolean(
    authHydrated && token && userHydrated && userId && checkpointHydrated,
  );

  useEffect(() => {
    if (!ready || !userId) return;
    void bootstrapOnboarding({ userId, reason: 'session' });
  }, [authHydrated, checkpointHydrated, ready, token, userHydrated, userId]);

  const onForeground = useEffectEvent(() => {
    if (
      ready &&
      userId &&
      isOnboardingSessionStale(currentCoordinatorState(), userId)
    ) {
      void bootstrapOnboarding({ userId, reason: 'foreground' });
    }
  });

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let previous: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (previous !== 'active' && nextState === 'active') onForeground();
      previous = nextState;
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return null;
}
