import { AppState, type AppStateStatus } from 'react-native';

/** Background gap after which the next foreground counts as a new session. */
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

function generateSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `s_${Date.now().toString(36)}_${rand}`;
}

let sessionId = generateSessionId();
let sessionStartedAt = Date.now();
let backgroundedAt: number | null = null;
let unsubscribe: (() => void) | null = null;

/** Current analytics session id. */
export function getSessionId(): string {
  return sessionId;
}

/** Starts a fresh session (cold start, or return after a long background). */
export function startSession(): string {
  sessionId = generateSessionId();
  sessionStartedAt = Date.now();
  backgroundedAt = null;
  return sessionId;
}

/** Milliseconds since the current session started. */
export function getSessionDurationMs(): number {
  return Math.max(0, Date.now() - sessionStartedAt);
}

/** Records the moment the app was backgrounded. */
export function markBackgrounded(): void {
  backgroundedAt = Date.now();
}

/** Milliseconds spent in the background since the last `markBackgrounded()`. */
export function getBackgroundDurationMs(): number {
  if (backgroundedAt == null) return 0;
  return Math.max(0, Date.now() - backgroundedAt);
}

/**
 * Rolls the session id across foreground/background transitions. Idempotent —
 * call once from bootstrap.
 */
export function startSessionWatch(): void {
  if (unsubscribe) return;

  const onChange = (state: AppStateStatus) => {
    if (state === 'active') {
      if (getBackgroundDurationMs() > SESSION_TIMEOUT_MS) startSession();
      backgroundedAt = null;
      return;
    }
    if (state === 'background') markBackgrounded();
  };

  const subscription = AppState.addEventListener('change', onChange);
  unsubscribe = () => subscription.remove();
}

export function stopSessionWatch(): void {
  unsubscribe?.();
  unsubscribe = null;
}
