import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import {
  CLEVERTAP_JOURNEY_EVENTS,
  trackCleverTapJourneyEvent,
} from '@/analytics/clevertap';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { logWarn } from '@/lib/observability/logging';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';
import {
  ensureSipRetentionReady,
  hasReportedSipRetention,
  markSipRetentionReported,
} from '@/store/analytics';
import { useUserStore } from '@/store/user';

/**
 * A SIP that is still live a week after it was created is the signal the ad
 * platforms are optimising towards: an installer who did not churn. It has no
 * moment of its own in the app — nobody taps anything on day 7 — so it is
 * derived from the orders list the app already reads, and reported at most once
 * per user per SIP.
 *
 * THE WINDOW, AND WHY IT HAS A CEILING
 *
 * A SIP qualifies between day 7 and day 30 of its life. The floor is the
 * retention definition. The ceiling is what makes the once-per-SIP promise hold
 * without a server: the persisted marker in `useSipRetentionStore` can be lost
 * (an Android reinstall with no Auto Backup), and without a ceiling every
 * long-running SIP would be re-reported on the next launch — the loudest
 * possible failure. With it, a lost marker can only cost a duplicate for a SIP
 * that is currently inside its window, and nothing at all once it is past.
 *
 * The ceiling also means the build that ships this does not backfill: SIPs
 * already older than 30 days are silently skipped rather than firing a burst of
 * retroactive conversions on first launch.
 */
const RETENTION_WINDOW_START_DAYS = 7;
const RETENTION_WINDOW_END_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

function daysSince(iso: string, now: number): number | null {
  const created = Date.parse(iso);
  if (Number.isNaN(created)) return null;
  return (now - created) / DAY_MS;
}

/**
 * The SIPs whose retention is reportable right now.
 *
 * `isLiveSipStatus` covers `order_paused` on purpose: retention here is "not
 * cancelled and not failed", and a paused SIP is neither — the user still owns
 * it and it still holds their money.
 *
 * One-time orders (`systematic: false`) are excluded: a lumpsum has nothing to
 * retain, it either bought units or it did not.
 */
export function selectRetainedSips(
  rows: readonly InvestmentOrderListItem[],
  now: number,
): InvestmentOrderListItem[] {
  return rows.filter((row) => {
    if (!row.id || !row.systematic) return false;
    if (!isLiveSipStatus(row.status)) return false;
    if (!row.createdAt) return false;
    const age = daysSince(row.createdAt, now);
    if (age === null) return false;
    return (
      age >= RETENTION_WINDOW_START_DAYS && age < RETENTION_WINDOW_END_DAYS
    );
  });
}

function buildParams(
  row: InvestmentOrderListItem,
  now: number,
): Record<string, string | number | boolean> {
  const age = row.createdAt ? daysSince(row.createdAt, now) : null;
  return {
    order_id: row.id,
    fund_id: row.fundId ?? 'unknown',
    frequency: String(row.frequency ?? 'unknown'),
    sip_amount: row.sipAmount,
    // Meta and GA4 read `value` + `currency` to price the conversion; without
    // them this lands as a countable-but-valueless event in both.
    value: row.sipAmount,
    currency: 'INR',
    days_since_created: age === null ? -1 : Math.floor(age),
  };
}

/**
 * Report every newly-qualifying SIP, once each. Safe to call on every orders
 * read: the marker suppresses repeats, and anything unexpected is swallowed —
 * this is telemetry hanging off a query the dashboard depends on, and it must
 * never be the reason that query fails.
 */
export function reportRetainedSips(
  rows: readonly InvestmentOrderListItem[],
  now: number = Date.now(),
): void {
  try {
    ensureSipRetentionReady();
    const userId = useUserStore.getState().user?.id;
    // No user means no key to dedupe against; firing now would report the SIP
    // again under the real id on the next read.
    if (!userId) return;

    for (const row of selectRetainedSips(rows, now)) {
      if (hasReportedSipRetention(userId, row.id)) continue;
      const params = buildParams(row, now);
      logAnalyticsEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_RETAINED_7D, params);
      trackCleverTapJourneyEvent(
        CLEVERTAP_JOURNEY_EVENTS.SIP_RETAINED_7D,
        params,
      );
      markSipRetentionReported(userId, row.id);
    }
  } catch (err) {
    if (__DEV__) logWarn('[sip-retention] report failed', err);
  }
}
