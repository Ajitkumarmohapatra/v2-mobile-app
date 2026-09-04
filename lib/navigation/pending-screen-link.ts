import type { Href } from 'expo-router';

/**
 * The screen a link asked for, held until the app is ready to show it.
 *
 * A link that names a screen behind the session — a mandate page sent over
 * WhatsApp, say — cannot simply navigate there: `/` is the only place that
 * knows whether this person has a session, whether the session is the broken
 * half-migrated kind, and which onboarding step they still owe us. So `/open`
 * parks the target here and hands control to `/`, which replays it once, at the
 * one moment the answer is "nothing is owed" — see the launch gate in
 * `app/index.tsx`.
 *
 * Deliberately in memory and not persisted. A parked target is the tail of a
 * tap that just happened; surviving a cold start would mean a link tapped days
 * ago hijacking an unrelated launch, and a cold-start deep link re-arms this on
 * its own anyway.
 */
let pending: Href | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function setPendingScreenLink(href: Href): void {
  if (pending === href) return;
  pending = href;
  notify();
}

export function peekPendingScreenLink(): Href | null {
  return pending;
}

/**
 * Subscribe to parks and clears, for `useSyncExternalStore`.
 *
 * A link tapped while the app is already running lands on `/open` with the
 * launch gate mounted behind it, so the replay cannot be a mount-time read: it
 * has to notice a target parked after the fact.
 */
export function subscribePendingScreenLink(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Drop the parked target.
 *
 * Pass the href that was acted on to make the clear conditional: a replay reads
 * the target during render and clears it in an effect, and in between a newer
 * link may have parked its own. Clearing unconditionally there would swallow it.
 */
export function clearPendingScreenLink(href?: Href): void {
  if (href !== undefined && pending !== href) return;
  if (pending === null) return;
  pending = null;
  notify();
}
