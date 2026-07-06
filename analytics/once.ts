import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import type { AnalyticsParams } from '@/analytics/types';

const seenEvents = new Set<string>();

function buildDedupeKey(
  name: string,
  scope: string,
  value: string | number | boolean | null | undefined,
): string {
  return `${name}:${scope}:${String(value ?? 'none')}`;
}

export function logAnalyticsEventOnce(
  name: string,
  scope: string,
  value: string | number | boolean | null | undefined,
  params?: AnalyticsParams,
): void {
  const key = buildDedupeKey(name, scope, value);
  if (seenEvents.has(key)) return;
  seenEvents.add(key);
  logAnalyticsEvent(name, params);
}

export function clearAnalyticsDedupeForTests(): void {
  seenEvents.clear();
}
