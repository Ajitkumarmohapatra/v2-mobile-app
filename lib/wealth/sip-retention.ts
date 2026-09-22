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

const RETENTION_WINDOW_START_DAYS = 7;
const RETENTION_WINDOW_END_DAYS = 30;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function calculateDaysSinceCreation(
  createdAt: string,
  currentTime: number,
): number | null {
  const createdAtTime = Date.parse(createdAt);
  if (Number.isNaN(createdAtTime)) return null;
  return (currentTime - createdAtTime) / MILLISECONDS_PER_DAY;
}

function selectSipsEligibleForRetention(
  investmentOrders: readonly InvestmentOrderListItem[],
  currentTime: number,
): InvestmentOrderListItem[] {
  return investmentOrders.filter((investmentOrder) => {
    if (!investmentOrder.id || !investmentOrder.systematic) return false;
    if (!isLiveSipStatus(investmentOrder.status)) return false;
    if (!investmentOrder.createdAt) return false;

    const ageInDays = calculateDaysSinceCreation(
      investmentOrder.createdAt,
      currentTime,
    );
    if (ageInDays === null) return false;

    return (
      ageInDays >= RETENTION_WINDOW_START_DAYS &&
      ageInDays < RETENTION_WINDOW_END_DAYS
    );
  });
}

function buildSipRetentionProperties(
  investmentOrder: InvestmentOrderListItem,
  currentTime: number,
): Record<string, string | number | boolean> {
  const ageInDays = investmentOrder.createdAt
    ? calculateDaysSinceCreation(investmentOrder.createdAt, currentTime)
    : null;

  return {
    order_id: investmentOrder.id,
    fund_id: investmentOrder.fundId ?? 'unknown',
    frequency: String(investmentOrder.frequency ?? 'unknown'),
    sip_amount: investmentOrder.sipAmount,
    value: investmentOrder.sipAmount,
    currency: 'INR',
    days_since_created: ageInDays === null ? -1 : Math.floor(ageInDays),
  };
}

export function reportRetainedSips(
  investmentOrders: readonly InvestmentOrderListItem[],
  currentTime: number = Date.now(),
): void {
  try {
    ensureSipRetentionReady();
    const userId = useUserStore.getState().user?.id;
    if (!userId) return;

    const retainedSips = selectSipsEligibleForRetention(
      investmentOrders,
      currentTime,
    );

    for (const retainedSip of retainedSips) {
      if (hasReportedSipRetention(userId, retainedSip.id)) continue;

      const eventProperties = buildSipRetentionProperties(
        retainedSip,
        currentTime,
      );
      logAnalyticsEvent(
        ANALYTICS_EVENT_NAMES.WEALTH_SIP_RETAINED_7D,
        eventProperties,
      );
      trackCleverTapJourneyEvent(
        CLEVERTAP_JOURNEY_EVENTS.SIP_RETAINED_7D,
        eventProperties,
      );
      markSipRetentionReported(userId, retainedSip.id);
    }
  } catch (error) {
    if (__DEV__) logWarn('[sip-retention] report failed', error);
  }
}
