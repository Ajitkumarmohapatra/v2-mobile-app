import type { FundDetailsResponse } from '../../api/types/wealth/fund.types';
import type {
  GrowOrderState,
  InvestmentOrderListItem,
} from '../../api/types/wealth/portfolio.types';
import { findFundByIsin, fundDisplayName } from './fund-display-name';
import { resolveGrowOrderState } from './grow-dashboard-model';
import { isSetupIncompleteSipStatus } from './sip-order-status';

export type DashboardStatusTone = 'success' | 'warning' | 'danger' | 'muted';

export interface DashboardListSetup {
  label: string;
  tone: DashboardStatusTone;
  /**
   * Which of the four `SIP_SETUP_STEPS` this order is on, or null when the
   * status names no step in that run. Null is what a card reads to mean "draw
   * no progress bar" — a step number invented for an unrecognised status would
   * claim progress this build cannot actually place.
   */
  step: number | null;
}

export interface WealthDashboardSipItem {
  id: string;
  name: string;
  displayName: string;
  fundId: string | null;
  isin: string | null;
  sipAmount: number;
  frequency: string;
  isSip: boolean;
  status: string;
  orderState: GrowOrderState | null;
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
  awaiting_kyc_approval: { label: 'KYC in review', tone: 'muted' },
  payment_pending: { label: 'Payment pending', tone: 'warning' },
  payment_expired: { label: 'Payment expired', tone: 'danger' },
  order_placed: { label: 'Active', tone: 'success' },
  order_active: { label: 'Active', tone: 'success' },
  order_paused: { label: 'Paused', tone: 'muted' },
  order_failed: { label: 'Failed', tone: 'danger' },
};

const SETUP_LINE: Record<string, DashboardListSetup> = {
  amount_selected: { label: 'Add bank account', tone: 'warning', step: 1 },
  bank_linked: { label: 'Setup autopay', tone: 'warning', step: 2 },
  mandate_pending: { label: 'Confirm autopay', tone: 'warning', step: 2 },
  consent_pending: { label: 'Confirm SIP', tone: 'warning', step: 3 },
  consent_verified: { label: 'No action needed', tone: 'muted', step: 4 },
  awaiting_kyc_approval: {
    label: 'Awaiting KYC approval',
    tone: 'muted',
    step: 4,
  },
  payment_pending: { label: 'Complete payment', tone: 'warning', step: 4 },
  payment_expired: { label: 'Failed', tone: 'danger', step: null },
  order_placed: { label: 'No action needed', tone: 'success', step: null },
  order_active: { label: 'No action needed', tone: 'success', step: null },
  order_paused: { label: 'No action needed', tone: 'muted', step: null },
  order_failed: { label: 'Failed', tone: 'danger', step: null },
};

const UNKNOWN_SETUP_LINE: DashboardListSetup = {
  label: 'In progress',
  tone: 'muted',
  step: null,
};

/**
 * A one-time order has no mandate, so it leaves the bank step for verification
 * directly. The step numbers stay the ones `getSipStageModel` hands the resume
 * screens, so the dashboard's bar and the screen its button opens are counting
 * the same run rather than two different ladders.
 *
 * `consent_verified` is where the two ladders part company. A SIP at that point
 * is waiting on nobody — the mandate debits it — so the shared line calls it
 * "No action needed" and greys it out. A one-time order has no mandate to debit:
 * the user still has to pay, and `getSipStageModel` routes it straight to
 * `SipPayment`. Leaving it grey advertised "nothing to do" over the one step
 * only the user can take.
 */
const ONE_TIME_SETUP_LINE = new Map<string, DashboardListSetup>([
  ['bank_linked', { label: 'Add your details', tone: 'warning', step: 3 }],
  ['consent_pending', { label: 'Confirm order', tone: 'warning', step: 3 }],
  ['consent_verified', { label: 'Complete payment', tone: 'warning', step: 4 }],
]);

function getListSetup(
  status: string,
  isSip: boolean,
): DashboardListSetup | null {
  const oneTimeSetup = isSip ? undefined : ONE_TIME_SETUP_LINE.get(status);
  return oneTimeSetup ?? SETUP_LINE[status] ?? UNKNOWN_SETUP_LINE;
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

function matchFund(
  funds: readonly FundDetailsResponse[] | undefined,
  isin: string | null,
  fundId: string | null,
): FundDetailsResponse | undefined {
  const byIsin = findFundByIsin(funds, isin);
  if (byIsin) return byIsin;
  const id = fundId?.trim();
  return id ? funds?.find((fund) => fund.fundId.trim() === id) : undefined;
}

export function buildDashboardSipItems(
  orders: readonly InvestmentOrderListItem[],
  funds?: readonly FundDetailsResponse[],
): WealthDashboardSipItem[] {
  return orders
    .filter(
      (order) =>
        Boolean(normalizeToken(order.id)) &&
        (normalizeToken(order.status) !== 'order_cancelled' ||
          resolveGrowOrderState(order) === 'not_collecting'),
    )
    .map((order) => {
      const status = normalizeToken(order.status);

      const statusMeta = getStatusMeta(status);
      const isSip = order.systematic !== false;
      const name = order.fundName || (isSip ? 'Your SIP' : 'Your investment');
      const fund = matchFund(funds, order.isin, order.fundId);

      return {
        id: order.id,
        name,
        displayName: order.fundAlias?.trim() || fundDisplayName(fund, name),
        fundId: order.fundId ?? null,
        isin: order.isin ?? null,
        sipAmount: order.sipAmount,
        frequency: order.frequency ?? '',
        isSip,
        status,
        orderState: resolveGrowOrderState(order),
        statusLabel: statusMeta.label,
        statusTone: statusMeta.tone,
        listSetup: getListSetup(status, isSip),
      };
    });
}
