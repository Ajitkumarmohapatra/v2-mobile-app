import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import type { AnalyticsParams } from '@/analytics/types';
import {
  hasFiredOncePersisted,
  markFiredOncePersisted,
} from '@/store/analytics';
import { useUserStore } from '@/store/user';

const seenEvents = new Set<string>();

function buildDedupeKey(
  userId: string | null,
  name: string,
  scope: string,
  value: string | number | boolean | null | undefined,
): string {
  return `${userId ?? 'anonymous'}:${name}:${scope}:${String(value ?? 'none')}`;
}

export function logAnalyticsEventOnce(
  name: string,
  scope: string,
  value: string | number | boolean | null | undefined,
  params?: AnalyticsParams,
): void {
  const userId = useUserStore.getState().user?.id ?? null;
  const key = buildDedupeKey(userId, name, scope, value);
  const hasAlreadyFired = seenEvents.has(key) || hasFiredOncePersisted(key);
  if (hasAlreadyFired) return;

  seenEvents.add(key);
  markFiredOncePersisted(key);
  logAnalyticsEvent(name, params);
}

export function clearAnalyticsDedupeForTests(): void {
  seenEvents.clear();
}
