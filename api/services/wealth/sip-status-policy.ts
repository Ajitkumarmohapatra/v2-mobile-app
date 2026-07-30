import { ApiError } from '@/api/errors';
import {
  WealthOrderStatus,
  type InvestmentOrderListItem,
} from '@/api/types/wealth';

/** core-server's refusal to rewrite the setup of an order that is past setup. */
export const ORDER_SETUP_LOCKED_CODE = 'ORDER_SETUP_LOCKED';

export function isOrderSetupLockedError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.errorCode === ORDER_SETUP_LOCKED_CODE) return true;
  const data = error.data as { error?: unknown; code?: unknown } | null;
  return (
    data?.error === ORDER_SETUP_LOCKED_CODE ||
    data?.code === ORDER_SETUP_LOCKED_CODE
  );
}

export type SipLifecyclePhase =
  | 'processing' // pre-active: amount_selected → order_placed
  | 'active' // order_active
  | 'paused' // order_paused
  | 'terminal'; // order_cancelled | order_failed

export type SipStatusTone = 'success' | 'info' | 'warning' | 'danger' | 'muted';

export interface SipStatusDescriptor {
  status: WealthOrderStatus | string;
  phase: SipLifecyclePhase;
  label: string;
  tone: SipStatusTone;
}

export interface SipCapabilities {
  /** Pause future instalments. Requires a live SIP. */
  canPause: boolean;
  /** Redeem units. Requires holdings (post-activation). */
  canRedeem: boolean;
  /** Cancel an in-progress order before it goes live. */
  canCancelOrder: boolean;
  /** Stop a live SIP. */
  canCancelSip: boolean;
  /** Credit against holdings. Requires holdings. */
  canLeverageCredit: boolean;
  /** Resume a paused SIP. */
  canResume: boolean;
  /** Edit the SIP amount mid-setup. */
  canEditAmount: boolean;
}

const EMPTY_CAPS: SipCapabilities = {
  canPause: false,
  canRedeem: false,
  canCancelOrder: false,
  canCancelSip: false,
  canLeverageCredit: false,
  canResume: false,
  canEditAmount: false,
};

function normalizeStatus(status: WealthOrderStatus | string): string {
  return String(status).trim().toLowerCase();
}

const DASHBOARD_EXCLUDED_STATUSES = new Set<string>([
  WealthOrderStatus.ORDER_CANCELLED,
  'cancelled',
  'canceled',
]);

/**
 * The only status whose setup screens (amount, fund, bank selection) are still
 * the user's to walk back through.
 *
 * Successful bank linking is the lock boundary: from `bank_linked` on, a
 * mandate exists or is about to against the amount the user was shown, and
 * core-server rejects amount/frequency/start-date edits with
 * `ORDER_SETUP_LOCKED`. Leaving those screens on the back stack would offer an
 * edit that can only fail — and, worse, invite a new SIP to be entered on top
 * of the old order's identity.
 */
const SIP_SETUP_EDITABLE_STATUSES = new Set<string>([
  WealthOrderStatus.AMOUNT_SELECTED,
]);

export function shouldRouteSipCreationBackToDetails(
  status: WealthOrderStatus | string | null | undefined,
): boolean {
  const normalized = String(status ?? '')
    .trim()
    .toLowerCase();
  return normalized !== '' && !SIP_SETUP_EDITABLE_STATUSES.has(normalized);
}

export function isDashboardEligibleSipStatus(
  status: WealthOrderStatus | string | null | undefined,
): boolean {
  const normalized = String(status ?? '')
    .trim()
    .toLowerCase();
  return normalized !== '' && !DASHBOARD_EXCLUDED_STATUSES.has(normalized);
}

export function hasDashboardEligibleSip(
  orders: Pick<InvestmentOrderListItem, 'status'>[] | null | undefined,
): boolean {
  return (
    orders?.some((order) => isDashboardEligibleSipStatus(order.status)) ?? false
  );
}

export function getSipLifecyclePhase(
  status: WealthOrderStatus | string,
): SipLifecyclePhase {
  switch (normalizeStatus(status)) {
    case WealthOrderStatus.ORDER_ACTIVE:
      return 'active';
    case WealthOrderStatus.ORDER_PAUSED:
      return 'paused';
    case WealthOrderStatus.ORDER_CANCELLED:
    case WealthOrderStatus.ORDER_FAILED:
      return 'terminal';
    default:
      // amount_selected, bank_linked, mandate_pending, consent_pending,
      // order_placed, and any unknown status: treat as processing.
      return 'processing';
  }
}

export function getSipCapabilities(
  status: WealthOrderStatus | string,
): SipCapabilities {
  switch (normalizeStatus(status)) {
    case WealthOrderStatus.AMOUNT_SELECTED:
      return { ...EMPTY_CAPS, canEditAmount: true };
    // Bank linked: a mandate is being taken against this amount, so the amount
    // is the backend's now. Cancelling and starting again is the only edit.
    case WealthOrderStatus.BANK_LINKED:
    case WealthOrderStatus.MANDATE_PENDING:
    case WealthOrderStatus.CONSENT_PENDING:
      return { ...EMPTY_CAPS, canCancelOrder: true };
    case WealthOrderStatus.ORDER_PLACED:
      // Placed server-side, not yet live. Cancel-order allowed; pause/redeem
      // blocked until activation creates holdings.
      return { ...EMPTY_CAPS, canCancelOrder: true };
    case WealthOrderStatus.ORDER_ACTIVE:
      return {
        ...EMPTY_CAPS,
        canPause: true,
        canRedeem: true,
        canCancelSip: true,
        canLeverageCredit: true,
      };
    case WealthOrderStatus.ORDER_PAUSED:
      return {
        ...EMPTY_CAPS,
        canResume: true,
        canRedeem: true,
        canCancelSip: true,
        canLeverageCredit: true,
      };
    case WealthOrderStatus.ORDER_CANCELLED:
    case WealthOrderStatus.ORDER_FAILED:
      return EMPTY_CAPS;
    default:
      return EMPTY_CAPS;
  }
}

function toTitleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

const EXPLICIT_LABELS: Record<string, string> = {
  [WealthOrderStatus.AMOUNT_SELECTED]: 'Amount selected',
  [WealthOrderStatus.BANK_LINKED]: 'Bank linked',
  [WealthOrderStatus.MANDATE_PENDING]: 'Mandate pending',
  [WealthOrderStatus.CONSENT_PENDING]: 'Consent pending',
  [WealthOrderStatus.ORDER_PLACED]: 'Order placed',
  [WealthOrderStatus.ORDER_ACTIVE]: 'Active',
  [WealthOrderStatus.ORDER_PAUSED]: 'Paused',
  [WealthOrderStatus.ORDER_CANCELLED]: 'Cancelled',
  [WealthOrderStatus.ORDER_FAILED]: 'Failed',
};

export function getSipStatusDescriptor(
  status: WealthOrderStatus | string,
): SipStatusDescriptor {
  const normalized = normalizeStatus(status);
  const phase = getSipLifecyclePhase(status);
  const label =
    EXPLICIT_LABELS[normalized] ??
    (normalized ? toTitleCase(normalized) : 'Status');

  let tone: SipStatusTone;
  switch (phase) {
    case 'active':
      tone = 'success';
      break;
    case 'paused':
      tone = 'warning';
      break;
    case 'terminal':
      tone = normalized === WealthOrderStatus.ORDER_FAILED ? 'danger' : 'muted';
      break;
    case 'processing':
    default:
      tone = 'warning';
      break;
  }

  return { status: normalized, phase, label, tone };
}
