import { QueryRecoveryState } from '@/components/app/_shared';
import HomeShell from '@/components/app/home/home-shell';
import { Page } from '@/components/ui-v2/page';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { launchEntryHref } from '@/lib/navigation/app-entry-routes';
import { AppRoute, href } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import {
  useOnboardingBootstrapStore,
  useOnboardingStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { Redirect } from 'expo-router';

export default function Index() {
  const authHydrated = useAuthStore((state) => state._hasHydrated);
  const token = useAuthStore((state) => state.token);
  const onboardingHydrated = useOnboardingStore((state) => state._hasHydrated);
  const hasCompletedWelcome = useOnboardingStore(
    (state) => state.hasCompletedWelcome,
  );
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const checkpointHydrated = useOnboardingBootstrapStore(
    (state) => state._hasHydrated,
  );
  const userId = useUserStore((state) => state.user?.id);
  const hasSession = Boolean(token && userId);
  const gate = useOnboardingGate(
    authHydrated &&
      onboardingHydrated &&
      userHydrated &&
      checkpointHydrated &&
      hasSession,
  );

  if (
    !authHydrated ||
    !onboardingHydrated ||
    !userHydrated ||
    !checkpointHydrated
  )
    return null;

  if (!hasSession) {
    return (
      <Redirect
        href={href(
          hasCompletedWelcome ? AppRoute.SignupVerifyMobile : AppRoute.Signup,
        )}
      />
    );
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
    // Marked as a launch destination: this redirect replaces `/`, so the step
    // it lands on has nothing behind it and must not send Back to the screen
    // that would only resolve it again. See `launchEntryHref`.
    return <Redirect href={launchEntryHref(gate.route)} />;
  }

  return <HomeShell />;
}
