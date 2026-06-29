import type { CleanParams } from '@/analytics/types';

/**
 * Drops duplicate events fired within a short window with the same name +
 * params (e.g. double navigation, re-render storms). Keeps provider calls clean.
 */
const WINDOW_MS = 800;
const lastSeen = new Map<string, number>();

function keyOf(event: string, params: CleanParams): string {
  return `${event}:${JSON.stringify(params)}`;
}

export function shouldDedupe(
  event: string,
  params: CleanParams,
  now: number,
): boolean {
  const key = keyOf(event, params);
  const prev = lastSeen.get(key);
  lastSeen.set(key, now);
  return prev !== undefined && now - prev < WINDOW_MS;
}

export function resetDedupe(): void {
  lastSeen.clear();
}
