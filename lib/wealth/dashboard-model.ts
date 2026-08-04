import type {
  InvestmentOrderListItem,
  WealthHolding,
} from '../../api/types/wealth/portfolio.types';
import type { WealthTransactionItem } from '../../api/types/wealth/transaction.types';
import { resolveAccumulatedValue } from './sip-accumulated-value';

export type DashboardStatusTone = 'success' | 'warning' | 'danger' | 'muted';

export interface WealthDashboardSipItem {
  id: string;
  name: string;
  /** Carried so a resumed order re-enters the flow against the same fund. */
  fundId: string | null;
  isin: string | null;
  sipAmount: number;
  frequency: string;
  status: string;
  statusLabel: string;
  statusTone: DashboardStatusTone;
  /** Successfully debited amount for this investment order alone. */
  sipValue: number | null;
  investedAmount: number | null;
  currentMarketValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  holdingAsOn: string | null;
}

/**
 * Value displayed on an active SIP card.
 *
 * Keeping the choice explicit prevents fund-level market value or the next
 * recurring debit from being substituted for this order's accumulated debit.
 */
export function selectSipCardValue(
  item: Pick<
    WealthDashboardSipItem,
    'sipValue' | 'currentMarketValue' | 'sipAmount'
  >,
): number | null {
  return item.sipValue;
}

/**
 * Setup states read left-to-right as the user's own progress, so an order
 * whose mandate the bank has approved never reads the same as one still
 * waiting on it.
 */
const STATUS_META: Record<
  string,
  { label: string; tone: DashboardStatusTone }
> = {
  amount_selected: { label: 'Amount selected', tone: 'warning' },
  bank_linked: { label: 'Bank linked', tone: 'warning' },
  mandate_pending: { label: 'Mandate pending', tone: 'warning' },
  consent_pending: { label: 'Mandate approved', tone: 'warning' },
  consent_verified: { label: 'Activating', tone: 'warning' },
  order_placed: { label: 'Activating', tone: 'warning' },
  order_active: { label: 'Active', tone: 'success' },
  order_paused: { label: 'Paused', tone: 'muted' },
  order_failed: { label: 'Failed', tone: 'danger' },
};

/**
 * The order status stays `mandate_pending` from the moment the mandate is
 * created until consent is collected, so two orders can sit on it while the
 * bank has already approved one of them. The mandate endpoint is the only
 * thing that knows the difference — fold it in when it is known.
 */
export function refineMandateStatus(
  orderStatus: string,
  mandateStatus: string | null | undefined,
): { label: string; tone: DashboardStatusTone } | null {
  if (normalizeToken(orderStatus) !== 'mandate_pending') return null;

  switch (normalizeToken(mandateStatus)) {
    case 'approved':
    case 'success':
    case 'active':
      return { label: 'Mandate approved', tone: 'warning' };
    case 'rejected':
      return { label: 'Mandate rejected', tone: 'danger' };
    case 'cancelled':
    case 'canceled':
      return { label: 'Mandate cancelled', tone: 'danger' };
    default:
      // Unknown, still pending, or not fetched yet: say nothing new.
      return null;
  }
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

function getStatusMeta(status: string) {
  return (
    STATUS_META[status] ?? {
      label: titleCaseStatus(status) || 'Status unavailable',
      tone: 'muted' as const,
    }
  );
}

export function buildDashboardSipItems(
  orders: readonly InvestmentOrderListItem[],
  holdings: readonly WealthHolding[],
  transactions: readonly WealthTransactionItem[] = [],
): WealthDashboardSipItem[] {
  const holdingsByIsin = new Map(
    holdings.map((holding) => [normalizeToken(holding.isin), holding]),
  );

  return orders
    .filter(
      (order) =>
        Boolean(normalizeToken(order.id)) &&
        normalizeToken(order.status) !== 'order_cancelled',
    )
    .map((order) => {
      const status = normalizeToken(order.status);
      const holding = order.isin
        ? holdingsByIsin.get(normalizeToken(order.isin))
        : undefined;
      const investedAmount = holding?.investedAmount ?? null;
      const currentMarketValue = holding?.currentMarketValue ?? null;
      const gainAmount =
        investedAmount == null || currentMarketValue == null
          ? null
          : currentMarketValue - investedAmount;
      const gainPercentage =
        gainAmount == null || !investedAmount
          ? null
          : (gainAmount / investedAmount) * 100;
      const statusMeta = getStatusMeta(status);

      return {
        id: order.id,
        // A missing `fundName` means the order list could not join the fund
        // row — it is not a verdict that the fund is gone. Saying so here made
        // healthy SIPs read as broken; the detail screen decides that only
        // after its own lookup completes.
        name: order.fundName || holding?.schemeName || 'Your SIP',
        fundId: order.fundId ?? null,
        isin: order.isin ?? null,
        sipAmount: order.sipAmount,
        frequency: order.frequency,
        status,
        statusLabel: statusMeta.label,
        statusTone: statusMeta.tone,
        sipValue: resolveAccumulatedValue(transactions, order.id),
        investedAmount,
        currentMarketValue,
        gainAmount,
        gainPercentage,
        holdingAsOn: holding?.asOn ?? null,
      };
    });
}
