import { QueryRecoveryState } from '@/components/app/_shared';
import HomeShell from '@/components/app/home/home-shell';
import { PendingScreenLinkGate } from '@/components/app/open/pending-screen-link-gate';
import { Page } from '@/components/ui-v2/page';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { launchEntryHref } from '@/lib/navigation/app-entry-routes';
import { AppRoute, href } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { v1StorageStatus } from '@/store/persistence';
import { useUserStore } from '@/store/user';
import { Redirect } from 'expo-router';
import { useEffect } from 'react';

export default function Index() {
  const authHydrated = useAuthStore((state) => state._hasHydrated);
  const token = useAuthStore((state) => state.token);
  const authUserId = useAuthStore((state) => state.user?.id);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const checkpointHydrated = useOnboardingBootstrapStore(
    (state) => state._hasHydrated,
  );
  const userId = useUserStore((state) => state.user?.id);

  const hydrated = authHydrated && userHydrated && checkpointHydrated;
  const hasSession = Boolean(token && (userId || authUserId));

  /**
   * A token with no user behind it, after every store has finished hydrating.
   *
   * Signup cannot produce this — `commitAuthenticatedMobileOtpSession` writes
   * the user before the token — so it means the session is broken rather than
   * in progress. The one way to reach it is a v1 -> v2 store update on a device
   * whose v1 data predates the storage bridge. Redirecting alone is what put
   * people on the OTP screen still holding a bearer token, which then rides
   * along on the OTP calls made from it.
   */
  const partialSession = Boolean(token) && !userId && !authUserId;

  const gate = useOnboardingGate(hydrated && hasSession);

  useEffect(() => {
    if (!hydrated || !partialSession) return;

    // "No v1 user" and "could not read v1 yet" look identical from here, and
    // only the first justifies deleting an account's data. A keystore that is
    // not ready — a device rebooted and not yet unlocked — resolves itself, so
    // wait for a definitive answer rather than wiping an intact session.
    if (v1StorageStatus() === 'unavailable') return;

    useAuthStore.getState().forceLogout('partial-session');
  }, [hydrated, partialSession]);

  if (!hydrated) return null;

  // Either the effect is about to clear the token and the next render falls
  // through to the redirect below, or v1 is unreadable this launch and the
  // session is being left alone until it is not.
  if (partialSession) return null;

  if (!hasSession) {
    return <Redirect href={href(AppRoute.SignupVerifyMobile)} />;
  }

  if (gate.loading) return null;
  if (gate.errorCause !== undefined) {
    return (
      <Page contentClassName="justify-center">
        <QueryRecoveryState
          error={gate.errorCause}
          retrying={gate.refreshing}
          title="Couldn't check your account"
          onRetry={gate.retry}
        />
      </Page>
    );
  }
  if (gate.step && gate.step !== 'done' && gate.route) {
    return <Redirect href={launchEntryHref(gate.route)} />;
  }

  // Last, on purpose: a screen parked by `/open` is replayed only once the gate
  // above has decided this user owes nothing — see `PendingScreenLinkGate`.
  return (
    <PendingScreenLinkGate>
      <HomeShell />
    </PendingScreenLinkGate>
  );
}
