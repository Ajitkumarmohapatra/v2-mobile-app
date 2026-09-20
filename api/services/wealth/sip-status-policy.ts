import {
  WealthOrderStatus,
  type InvestmentOrderListItem,
} from '@/api/types/wealth';

export type SipLifecyclePhase =
  | 'processing' // setup in flight: amount_selected → consent_pending
  | 'live' // order_placed | order_active | order_paused
  | 'terminal'; // order_cancelled | order_failed

export type SipStatusTone = 'success' | 'info' | 'warning' | 'danger' | 'muted';

export interface SipStatusDescriptor {
  status: WealthOrderStatus | string;
  phase: SipLifecyclePhase;
  label: string;
  tone: SipStatusTone;
}

/**
 * What a screen may offer for an order in this status.
 *
 * Only the two capabilities something actually reads. `canRedeem` and
 * `canLeverageCredit` were never consulted — the withdraw and credit screens
 * decide eligibility from holdings, which is the real question — and
 * `canCancelOrder` was worse than unused: it was granted from `bank_linked`
 * onward while core-server's cancel endpoint accepts `order_placed` alone, so
 * wiring it up would have offered a button that could only 400. Add a
 * capability back when a caller needs it, with the status set checked against
 * the endpoint that serves it.
 */
export interface SipCapabilities {
  /** Stop a live SIP. Support hand-off, not an API call. */
  canCancelSip: boolean;
  /** Edit the SIP amount mid-setup. */
  canEditAmount: boolean;
}

const EMPTY_CAPS: SipCapabilities = {
  canCancelSip: false,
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

/**
 * Where an order sits in its life, in the three states the UI distinguishes.
 *
 * `order_placed` is `live`. Core-server derives the status it returns from the
 * order's purchase plans at read time and collapses every running plan state —
 * created, submitted, confirmed, active, successful, completed — onto
 * `order_placed`, so it is the steady state of a running SIP and not a stage on
 * the way to one. `order_active` and `order_paused` reach the client only
 * through the read-time fallback, for legacy rows that carry no plans; they are
 * spellings of the same live state rather than states of their own.
 */
export function getSipLifecyclePhase(
  status: WealthOrderStatus | string,
): SipLifecyclePhase {
  switch (normalizeStatus(status)) {
    case WealthOrderStatus.ORDER_PLACED:
    case WealthOrderStatus.ORDER_ACTIVE:
    case WealthOrderStatus.ORDER_PAUSED:
      return 'live';
    case WealthOrderStatus.ORDER_CANCELLED:
    case WealthOrderStatus.ORDER_FAILED:
    // An order whose payment window ran out is closed for good — core-server
    // will not accept a payment for it and there is no status it moves on to.
    // Reading it as `processing` kept it in every "still being set up" bucket
    // the UI has, waiting on something that was never going to arrive.
    case WealthOrderStatus.PAYMENT_EXPIRED:
      return 'terminal';
    default:
      // amount_selected, bank_linked, mandate_pending, consent_pending, and any
      // unknown status: treat as processing.
      return 'processing';
  }
}

/**
 * What the post-consent screen may claim about an order.
 *
 * `order_placed` is the SIP, not a step before it, so consent verified and an
 * order placed is the success this screen exists to report. `settling` is
 * reserved for the window in which the backend has committed to neither — a
 * status still in setup, or none read back yet.
 */
export type SipOrderOutcome = 'settling' | 'succeeded' | 'failed';

/**
 * The order APIs are not consistent about the `order_` prefix — the dashboard
 * filter above already carries `cancelled`/`canceled` aliases for the same
 * reason. An unrecognised spelling here does not just mislabel a badge: it
 * keeps the post-consent screen polling forever, so the aliases are mapped.
 */
const OUTCOME_STATUS_ALIASES: Record<string, string> = {
  active: WealthOrderStatus.ORDER_ACTIVE,
  paused: WealthOrderStatus.ORDER_PAUSED,
  cancelled: WealthOrderStatus.ORDER_CANCELLED,
  canceled: WealthOrderStatus.ORDER_CANCELLED,
  failed: WealthOrderStatus.ORDER_FAILED,
  failure: WealthOrderStatus.ORDER_FAILED,
  rejected: WealthOrderStatus.ORDER_FAILED,
};

export function getSipOrderOutcome(
  status: WealthOrderStatus | string | null | undefined,
): SipOrderOutcome {
  if (status == null || String(status).trim() === '') return 'settling';
  const normalized = normalizeStatus(status);
  const canonical = OUTCOME_STATUS_ALIASES[normalized] ?? normalized;
  switch (getSipLifecyclePhase(canonical)) {
    case 'live':
      return 'succeeded';
    case 'terminal':
      return 'failed';
    default:
      return 'settling';
  }
}

export function isSipOrderDecided(
  status: WealthOrderStatus | string | null | undefined,
): boolean {
  if (getSipOrderOutcome(status) !== 'settling') return true;
  return normalizeStatus(status ?? '') === WealthOrderStatus.PAYMENT_PENDING;
}

/**
 * `systematic` defaults to `true` — the SIP reading — for the same reason
 * `normalizers.ts` defaults the field that way: an order that arrives without
 * it is far more likely to be a SIP from an older payload than a lumpsum, and
 * defaulting the other way would silently strip Cancel from a real running SIP.
 * Every existing caller that passes only a status therefore keeps its current
 * answer.
 */
export function getSipCapabilities(
  status: WealthOrderStatus | string,
  systematic: boolean = true,
): SipCapabilities {
  // A one-time order can never be cancelled, whatever its status says.
  // core-server refuses the call outright — `cancelInvestmentOrder` 400s with
  // "A lumpsum investment order cannot be cancelled" — so the CTA would be a
  // button whose only possible outcome is an error dialog. There is nothing
  // recurring to stop either: the money was taken once and is already with the
  // fund house.
  const cancellable = systematic;

  switch (normalizeStatus(status)) {
    case WealthOrderStatus.AMOUNT_SELECTED:
      return { ...EMPTY_CAPS, canEditAmount: true };
    // Live. Stopping the SIP is the support hand-off, never the cancel-order
    // API. The amount is the backend's from `bank_linked` on — a mandate has
    // been taken against it — so raising it is a new SIP, not an edit.
    case WealthOrderStatus.ORDER_PLACED:
    case WealthOrderStatus.ORDER_ACTIVE:
      return { ...EMPTY_CAPS, canCancelSip: cancellable };
    // Everything else offers nothing: setup in flight, a legacy paused row with
    // no schedule left to stop, a terminal order, or a status this build does
    // not know. The last of those is why the default must stay empty — an
    // unrecognised status may never be handed a CTA.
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
  [WealthOrderStatus.ORDER_PLACED]: 'Active',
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
    case 'live':
      tone =
        normalized === WealthOrderStatus.ORDER_PAUSED ? 'warning' : 'success';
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
