import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { AppRoute, href } from '@/lib/routes';
import type { Href } from 'expo-router';

export interface UseMobileVerifiedRoute {
  /** Where to send the user next. Null until the destination is resolved. */
  route: Href | null;
}

/**
 * Post-login check: after the mobile OTP verifies, decide where the user
 * belongs.
 *
 * This is the shared onboarding gate — the user, their lead and their bank
 * accounts are fetched fresh, then the first unfinished step wins. Reading the
 * persisted profile instead would send a reinstalling user to whatever step
 * their old device had reached.
 *
 * The fetch runs behind the success splash, so it costs no extra wait. If it
 * fails we fall back to the name screen: that is the first onboarding step, so
 * a user who has already done it is moved straight on by its own gate, and one
 * who has not is exactly where they need to be. Never a blank screen.
 */
export function useMobileVerifiedRoute(
  enabled: boolean,
): UseMobileVerifiedRoute {
  const gate = useOnboardingGate(enabled);

  if (!enabled) return { route: null };
  if (gate.loading) return { route: null };

  return { route: gate.route ?? href(AppRoute.SignupName) };
}
