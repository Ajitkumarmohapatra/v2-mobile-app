/**
 * Single source of truth for what a not-yet-live SIP is waiting on, what the
 * user must do next, and where that action resumes.
 *
 * Backend contract (`core-server` `InvestmentOrderStatus`), in order:
 *   amount_selected → bank_linked → mandate_pending → consent_pending
 *   → consent_verified → order_placed → order_active
 *
 * The list endpoint (`GET /wealth/investment-order`) returns only
 * `id, isin, fundName, status, sipAmount, frequency, createdAt` — no resume
 * hint and no mandate state — so the stage is derived here from `status`, plus
 * the per-order mandate endpoint for the one status that is ambiguous.
 */

import { AppRoute } from '@/lib/routes';

/** Where the order sits in the setup journey. */
export type SipStageKey =
  'bank' | 'mandate' | 'consent' | 'activating' | 'failed';

/**
 * What the user is expected to do.
 * - `action_required`: blocked on the user; card shows a CTA.
 * - `in_progress`: blocked on us or the bank; informational only.
 * - `failed`: setup stopped and needs a fresh attempt.
 */
export type SipStageState = 'action_required' | 'in_progress' | 'failed';

export type SipStageTone = 'action' | 'progress' | 'danger';

export interface SipStageModel {
  stage: SipStageKey;
  state: SipStageState;
  tone: SipStageTone;
  /** The one prominent status line. Never competes with completed steps. */
  label: string;
  /** Short plain explanation of what is happening / what unblocks it. */
  subtext: string;
  /** 1-based position in the setup journey, for the muted "Step x of y". */
  step: number;
  /** CTA copy. Null when there is nothing for the user to do. */
  ctaLabel: string | null;
  /** Route the CTA resumes at. Null when there is no user action. */
  route: SipResumeRoute | null;
}

export type SipResumeRoute =
  | AppRoute.SipBankAccountSelect
  | AppRoute.SipBankAccountMandate
  | AppRoute.WealthAdditionalDetailsCompliance
  | AppRoute.SipCreate;

/** Setup steps the user progresses through, for "Step x of 4". */
export const SIP_SETUP_STEPS = 4;

function normalize(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

/**
 * The order status stays `mandate_pending` from mandate creation until consent
 * is collected, so an order the bank has already approved is indistinguishable
 * from one still waiting. `GET /investment-order/:id/mandate/status` is the
 * only thing that separates them.
 *
 * `MandateStatus` in core-server is upper-case:
 * CREATED | SUBMITTED | APPROVED | REJECTED | CANCELLED.
 *
 * REJECTED / CANCELLED are not handled here: core-server treats a dead latest
 * mandate as `order_cancelled` and drops the order from the list response, so
 * such an order never reaches the dashboard.
 */
function isMandateApproved(mandateStatus: string | null | undefined): boolean {
  switch (normalize(mandateStatus)) {
    case 'approved':
    case 'success':
    case 'active':
      return true;
    default:
      return false;
  }
}

/**
 * Derive the stage from the backend status. `mandateStatus` is optional and
 * only consulted for `mandate_pending`; while it is unknown the card stays on
 * the safe "waiting on the bank" reading rather than inventing progress.
 */
export function getSipStageModel(
  status: string | null | undefined,
  mandateStatus?: string | null,
): SipStageModel {
  switch (normalize(status)) {
    case 'amount_selected':
      return {
        stage: 'bank',
        state: 'action_required',
        tone: 'action',
        label: 'Add a bank account',
        subtext: 'Your amount is saved. Link a bank to set up auto-debit.',
        step: 1,
        ctaLabel: 'Add bank account',
        route: AppRoute.SipBankAccountSelect,
      };

    case 'bank_linked':
      return {
        stage: 'mandate',
        state: 'action_required',
        tone: 'action',
        label: 'Approve auto-debit',
        subtext:
          'Approve the mandate once so instalments can be debited automatically.',
        step: 2,
        ctaLabel: 'Approve mandate',
        route: AppRoute.SipBankAccountSelect,
      };

    case 'mandate_pending':
      // Approved by the bank but consent not yet collected: the user is now
      // blocked on the final step, not on the bank.
      if (isMandateApproved(mandateStatus)) {
        return {
          stage: 'consent',
          state: 'action_required',
          tone: 'action',
          label: 'Finish verification',
          subtext: 'Mandate approved. Complete your details to start this SIP.',
          step: 3,
          ctaLabel: 'Finish setup',
          route: AppRoute.WealthAdditionalDetailsCompliance,
        };
      }
      // A mandate already exists for this order, and core-server refuses to
      // move its bank while one does. Resuming on the account list therefore
      // offered a change that could only 400 — the mandate screen is the one
      // step that can still act on this order.
      return {
        stage: 'mandate',
        state: 'in_progress',
        tone: 'progress',
        label: 'Waiting for bank approval',
        subtext:
          'Your bank is approving the auto-debit mandate. This can take a little time.',
        step: 2,
        ctaLabel: 'Check mandate',
        route: AppRoute.SipBankAccountMandate,
      };

    case 'consent_pending':
      return {
        stage: 'consent',
        state: 'action_required',
        tone: 'action',
        label: 'Finish verification',
        subtext:
          'Mandate approved. Complete your details and confirm to start this SIP.',
        step: 3,
        ctaLabel: 'Finish setup',
        route: AppRoute.WealthAdditionalDetailsCompliance,
      };

    case 'consent_verified':
    case 'order_placed':
      return {
        stage: 'activating',
        state: 'in_progress',
        tone: 'progress',
        label: 'Activating',
        subtext:
          'Everything is done. This SIP goes live once the exchange confirms it.',
        step: 4,
        ctaLabel: null,
        route: null,
      };

    case 'order_failed':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: 'Setup failed',
        subtext: 'This SIP could not be set up. Start again to retry.',
        step: 1,
        ctaLabel: 'Try again',
        route: AppRoute.SipCreate,
      };

    default:
      // Unknown / future status: never claim progress or offer a wrong action.
      return {
        stage: 'activating',
        state: 'in_progress',
        tone: 'progress',
        label: 'In progress',
        subtext: 'This SIP is still being set up.',
        step: 1,
        ctaLabel: null,
        route: null,
      };
  }
}
