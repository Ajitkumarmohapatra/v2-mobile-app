import {
  clearPendingScreenLink,
  peekPendingScreenLink,
  subscribePendingScreenLink,
} from '@/lib/navigation/pending-screen-link';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Replays the screen a link asked for, once the launch gate has nothing to say.
 *
 * Wrapped around what `/` renders when a user is signed in and owes us nothing,
 * so a parked target is honoured at exactly one moment: never in front of the
 * OTP screen, never in front of an unfinished onboarding step, and never before
 * the stores have hydrated. Everything upstream of that renders instead of this,
 * and the target simply waits — which is what makes a mandate link sent to
 * somebody who has to sign in first still land on the mandate page afterwards.
 *
 * Navigates from a focus effect and clears the target only once it has fired.
 * A `<Redirect>` here dropped every link: it navigates only if `/` is focused
 * when its effect runs, and `/` is not — on a cold start it is mid-replace from
 * `/open`, on a warm one `/open` sits on top of it — so it waited for focus,
 * and clearing the target in the meantime unmounted it before focus arrived.
 */
export function PendingScreenLinkGate({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribePendingScreenLink,
    peekPendingScreenLink,
    peekPendingScreenLink,
  );

  useFocusEffect(
    useCallback(() => {
      if (!target) return;
      router.replace(target);
      clearPendingScreenLink(target);
    }, [target]),
  );

  if (target) return null;

  return <>{children}</>;
}

export default PendingScreenLinkGate;
