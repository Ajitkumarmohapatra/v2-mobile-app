import type { InvestmentOrderListItem } from '../../api/types/wealth/portfolio.types';
import { isSetupIncompleteSipStatus } from './sip-order-status';

export type DashboardStatusTone = 'success' | 'warning' | 'danger' | 'muted';

export interface DashboardListSetup {
  label: string;
  tone: DashboardStatusTone;
}

export interface WealthDashboardSipItem {
  id: string;
  name: string;
  fundId: string | null;
  isin: string | null;
  sipAmount: number;
  frequency: string;
  status: string;
  statusLabel: string;
  statusTone: DashboardStatusTone;
  listSetup: DashboardListSetup | null;
}

const STATUS_META: Record<
  string,
  { label: string; tone: DashboardStatusTone }
> = {
  amount_selected: { label: 'Pending', tone: 'warning' },
  bank_linked: { label: 'Pending', tone: 'warning' },
  mandate_pending: { label: 'Pending', tone: 'warning' },
  consent_pending: { label: 'Pending', tone: 'warning' },
  consent_verified: { label: 'Pending', tone: 'muted' },
  order_placed: { label: 'Active', tone: 'success' },
  // Legacy spellings of the same live state — see `isLiveSipStatus`.
  order_active: { label: 'Active', tone: 'success' },
  order_paused: { label: 'Paused', tone: 'muted' },
  order_failed: { label: 'Failed', tone: 'danger' },
};

const SETUP_LINE: Record<string, DashboardListSetup> = {
  amount_selected: { label: 'Add bank account', tone: 'warning' },
  bank_linked: { label: 'Setup autopay', tone: 'warning' },
  mandate_pending: { label: 'Confirm autopay', tone: 'warning' },
  consent_pending: { label: 'Confirm SIP', tone: 'warning' },
  consent_verified: { label: 'No action needed', tone: 'muted' },
  // One live state, three spellings — so one line. `order_active` used to read
  // "Active", which restated the badge beside it instead of answering the
  // question this line asks, which is what the user has to do about it.
  order_placed: { label: 'No action needed', tone: 'success' },
  order_active: { label: 'No action needed', tone: 'success' },
  order_paused: { label: 'No action needed', tone: 'muted' },
  order_failed: { label: 'Failed', tone: 'danger' },
};

/**
 * A status this build does not know still gets a line, and a neutral one: the
 * card is the user's only route to the order, and one with no second line reads
 * as a rendering fault rather than as a SIP mid-journey.
 */
const UNKNOWN_SETUP_LINE: DashboardListSetup = {
  label: 'In progress',
  tone: 'muted',
};

function getListSetup(status: string): DashboardListSetup | null {
  return SETUP_LINE[status] ?? UNKNOWN_SETUP_LINE;
}

function normalizeToken(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function titleCaseStatus(status: string): string {
  return status
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function getStatusMeta(status: string): {
  label: string;
  tone: DashboardStatusTone;
} {
  return (
    STATUS_META[status] ?? {
      label: titleCaseStatus(status) || 'Status unavailable',
      tone: isSetupIncompleteSipStatus(status) ? 'warning' : 'muted',
    }
  );
}

export function buildDashboardSipItems(
  orders: readonly InvestmentOrderListItem[],
): WealthDashboardSipItem[] {
  return orders
    .filter(
      (order) =>
        Boolean(normalizeToken(order.id)) &&
        normalizeToken(order.status) !== 'order_cancelled',
    )
    .map((order) => {
      const status = normalizeToken(order.status);

      const statusMeta = getStatusMeta(status);

      return {
        id: order.id,
        name: order.fundName || 'Your SIP',
        fundId: order.fundId ?? null,
        isin: order.isin ?? null,
        sipAmount: order.sipAmount,
        frequency: order.frequency,
        status,
        statusLabel: statusMeta.label,
        statusTone: statusMeta.tone,
        listSetup: getListSetup(status),
      };
    });
}
