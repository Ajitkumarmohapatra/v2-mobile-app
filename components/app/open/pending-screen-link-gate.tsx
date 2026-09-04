import {
  clearPendingScreenLink,
  peekPendingScreenLink,
  subscribePendingScreenLink,
} from '@/lib/navigation/pending-screen-link';
import { Redirect } from 'expo-router';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Replays the screen a link asked for, once the launch gate has nothing to say.
 *
 * Wrapped around what `/` renders when a user is signed in and owes us nothing,
 * so a parked target is honoured at exactly one moment: never in front of the
 * OTP screen, never in front of an unfinished onboarding step, and never before
 * the stores have hydrated. Everything upstream of that renders instead of this,
 * and the target simply waits — which is what makes a mandate link sent to
 * somebody who has to sign in first still land on the mandate page afterwards.
 */
export function PendingScreenLinkGate({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribePendingScreenLink,
    peekPendingScreenLink,
    peekPendingScreenLink,
  );

  // Cleared after the redirect is rendered, not before: consuming it during
  // render would drop the target on any re-render React decides to throw away.
  useEffect(() => {
    if (target) clearPendingScreenLink(target);
  }, [target]);

  if (target) return <Redirect href={target} />;

  return <>{children}</>;
}

export default PendingScreenLinkGate;
