import type { InvestmentOrderListItem } from '@/api/types/wealth/portfolio.types';
import { formatRupees } from '@/lib/utils/currency';

/**
 * The "you just started this" strip on invest home, derived and nothing else.
 *
 * It reads the same investment-order list the dashboard already loads, so no
 * screen pays for a second call, and narrows it to orders that went live in the
 * last day — the only window in which "Order confirmed" is news to the user.
 */

const RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * A server clock a few minutes ahead of the device's is not an order created in
 * the future. Anything further ahead is bad data and stays out, so a wrong
 * timestamp cannot pin a card to the top of home forever.
 */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

/** Only a live order is confirmed. Pending setup belongs to the pending list. */
const RECENT_STATUS = 'order_active';

export interface RecentSipOrder {
  id: string;
  /** Left half of the headline — what happened. */
  title: string;
  /** Right half — what the user has to do about it. Nothing, hence the card. */
  note: string;
  /** Instalment, already formatted (`₹150`). */
  amount: string;
  /** `Daily` / `Monthly`, as the backend named it. */
  cadence: string;
  createdAtMs: number;
}

function normalizeToken(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function cadenceLabel(frequency: string | null | undefined): string {
  const value = normalizeToken(frequency);
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * `null` for anything unparseable. `createdAt` without a timezone is read as
 * device-local, which is what the backend means by it.
 */
function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function isRecentTimestamp(createdAtMs: number, now: number): boolean {
  const elapsed = now - createdAtMs;
  return elapsed <= RECENT_WINDOW_MS && elapsed >= -CLOCK_SKEW_MS;
}

/** Newest first, so the SIP the user just confirmed is the card they land on. */
export function buildRecentSipOrders(
  orders: readonly InvestmentOrderListItem[],
  now: number,
): RecentSipOrder[] {
  const recent: RecentSipOrder[] = [];

  for (const order of orders) {
    const id = order.id?.trim();
    if (!id) continue;
    if (normalizeToken(order.status) !== RECENT_STATUS) continue;

    const createdAtMs = parseTimestamp(order.createdAt);
    // An order with no readable creation time cannot be claimed as recent.
    if (createdAtMs == null || !isRecentTimestamp(createdAtMs, now)) continue;

    recent.push({
      id,
      title: 'Order confirmed',
      note: 'No action needed',
      amount: formatRupees(Math.round(order.sipAmount ?? 0)),
      cadence: cadenceLabel(order.frequency),
      createdAtMs,
    });
  }

  return recent.sort((a, b) => b.createdAtMs - a.createdAtMs);
}
