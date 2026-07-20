import type {
  InvestmentOrderListItem,
  WealthHolding,
} from '../../api/types/wealth/portfolio.types';

export type DashboardStatusTone = 'success' | 'warning' | 'danger' | 'muted';

export interface WealthDashboardSipItem {
  id: string;
  name: string;
  sipAmount: number;
  frequency: string;
  status: string;
  statusLabel: string;
  statusTone: DashboardStatusTone;
  investedAmount: number | null;
  currentMarketValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  holdingAsOn: string | null;
}

const STATUS_META: Record<
  string,
  { label: string; tone: DashboardStatusTone }
> = {
  amount_selected: { label: 'Amount selected', tone: 'warning' },
  bank_linked: { label: 'Bank linked', tone: 'warning' },
  mandate_pending: { label: 'Mandate pending', tone: 'warning' },
  consent_pending: { label: 'Consent pending', tone: 'warning' },
  consent_verified: { label: 'Consent verified', tone: 'warning' },
  order_placed: { label: 'Order placed', tone: 'warning' },
  order_active: { label: 'Active', tone: 'success' },
  order_paused: { label: 'Paused', tone: 'muted' },
  order_failed: { label: 'Failed', tone: 'danger' },
};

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
        name: order.fundName || holding?.schemeName || 'Fund unavailable',
        sipAmount: order.sipAmount,
        frequency: order.frequency,
        status,
        statusLabel: statusMeta.label,
        statusTone: statusMeta.tone,
        investedAmount,
        currentMarketValue,
        gainAmount,
        gainPercentage,
        holdingAsOn: holding?.asOn ?? null,
      };
    });
}
