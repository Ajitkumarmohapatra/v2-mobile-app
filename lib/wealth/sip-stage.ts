/**
 * Single source of truth for what a not-yet-live SIP is waiting on, what the
 * user must do next, and where that action resumes.
 *
 * Backend contract (`core-server` `InvestmentOrderStatus`), in order:
 *   amount_selected → bank_linked → mandate_pending → consent_pending
 *   → consent_verified → order_placed
 *
 * `order_placed` is where setup ends and the live SIP begins — the details
 * screen stops asking for a stage there. The branch below survives for the
 * moment between consent and the first plan read, and for any caller that has
 * only a status to go on.
 *
 * The list endpoint (`GET /wealth/investment-order`) returns only
 * `id, isin, fundName, status, sipAmount, frequency, createdAt` — no resume
 * hint and no mandate state — so the stage is derived here from `status`, plus
 * the per-order mandate endpoint for the one status that is ambiguous.
 */

import { AppRoute } from '@/lib/routes';
import type { MandateLookupState } from '@/lib/wealth/mandate-status';

/** Where the order sits in the setup journey. */
export type SipStageKey =
  'bank' | 'mandate' | 'consent' | 'activating' | 'live' | 'failed';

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
  | AppRoute.SipBankAccountMandateFailed
  | AppRoute.WealthAdditionalDetailsAddress
  | AppRoute.SipReadiness
  | AppRoute.WealthKycDigilocker
  | AppRoute.SipConsent
  | AppRoute.SipCreate;

export interface PostMandateReadiness {
  additionalDetailsComplete: boolean | null;
  /**
   * Accepted but no longer consulted, so the dashboard and SIP-details callers
   * that still read the gate keep compiling.
   *
   * The readiness step reads KYC itself, *after* pre-verification has refreshed
   * the investor readiness `GET /wealth/kyc/evaluation` is computed from.
   * Deciding KYC from a read taken before that refresh is how a user who needed
   * no KYC was still sent through it — and, worse, how an unreadable KYC gate
   * could block the one screen that fixes it.
   */
  kycNeeded?: boolean | null;
}

export interface SipStageContext {
  mandateLookup?: MandateLookupState;
  mandateStatus?: string | null;
  additionalDetailsComplete?: boolean | null;
  kycNeeded?: boolean | null;
}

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
 * REJECTED / CANCELLED are handled by the caller's `mandateLookup`, not here: a
 * declined mandate leaves the order open, so it stays on the dashboard with a
 * retry rather than disappearing into a fresh SIP.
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
 * One post-mandate routing policy for live authorization and resumed orders.
 * Null means the next dependency is still loading or unreadable, so callers
 * must wait/fail closed instead of guessing a screen.
 *
 * Once the details gate is satisfied the answer is always the readiness step —
 * never KYC or consent directly. That step is the *only* thing in V2 that
 * re-runs `POST /wealth/pre-verification` after the profile is complete, and
 * therefore the only thing that re-enters core-server's
 * `USER_PAN_VERIFIED → handleStartOnboarding` chain. Routing past it lands the
 * user on consent with no FP investment account, where the order is placed and
 * then failed by `loadOrderPlacementContext` — unrecoverably, for that order.
 * It resolves KYC vs consent itself, with gates read *after* that refresh.
 */
export function resolvePostMandateRoute(
  readiness: PostMandateReadiness,
): SipResumeRoute | null {
  if (readiness.additionalDetailsComplete == null) return null;
  if (!readiness.additionalDetailsComplete) {
    // The first of the three details screens. It forwards on its own to
    // whichever one still owes something, so this stays right however the
    // backend splits the remaining fields.
    return AppRoute.WealthAdditionalDetailsAddress;
  }
  return AppRoute.SipReadiness;
}

function normalizeContext(
  contextOrMandateStatus?: SipStageContext | string | null,
): SipStageContext {
  if (
    typeof contextOrMandateStatus === 'string' ||
    contextOrMandateStatus == null
  ) {
    return {
      mandateStatus: contextOrMandateStatus,
      mandateLookup: contextOrMandateStatus ? 'locked' : undefined,
    };
  }
  return contextOrMandateStatus;
}

function postMandateStage(context: SipStageContext): SipStageModel {
  const route = resolvePostMandateRoute({
    additionalDetailsComplete: context.additionalDetailsComplete ?? null,
    kycNeeded: context.kycNeeded ?? null,
  });
  return {
    stage: 'consent',
    state: route ? 'action_required' : 'in_progress',
    tone: route ? 'action' : 'progress',
    label: route ? 'Finish verification' : 'Resolving next step',
    subtext: route
      ? 'Mandate approved. Complete the remaining checks to start this SIP.'
      : 'AutoPay is approved. We are checking what remains for this SIP.',
    step: 3,
    ctaLabel: route ? 'Finish setup' : null,
    route,
  };
}

function mandateInProgressStage(): SipStageModel {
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
}

function mandateLookupPendingStage(): SipStageModel {
  return {
    stage: 'mandate',
    state: 'in_progress',
    tone: 'progress',
    label: 'Checking AutoPay',
    subtext: 'We are checking the current mandate before resuming this SIP.',
    step: 2,
    ctaLabel: null,
    route: null,
  };
}

/**
 * Derive the stage from the backend status. `mandateStatus` is optional and
 * only consulted for `mandate_pending`; while it is unknown the card stays on
 * the safe "waiting on the bank" reading rather than inventing progress.
 */
export function getSipStageModel(
  status: string | null | undefined,
  contextOrMandateStatus?: SipStageContext | string | null,
): SipStageModel {
  const context = normalizeContext(contextOrMandateStatus);
  const mandateApproved =
    context.mandateLookup === 'approved' ||
    isMandateApproved(context.mandateStatus);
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
      if (mandateApproved) return postMandateStage(context);
      if (context.mandateLookup === 'locked') return mandateInProgressStage();
      // A declined mandate is not a dead order: the order is still
      // `bank_linked`, so the fix is another mandate attempt on it — never a
      // whole new SIP, which would leave this one orphaned.
      if (context.mandateLookup === 'failed') {
        return {
          stage: 'mandate',
          state: 'action_required',
          tone: 'danger',
          label: 'AutoPay was not approved',
          subtext:
            'Your bank declined the auto-debit mandate. This SIP is still open — try AutoPay again, with this bank or another one.',
          step: 2,
          ctaLabel: 'Retry AutoPay',
          // Straight to the failure screen, which generates a fresh
          // authorisation link on arrival. Resuming on the init screen only to
          // be bounced here wasted a status read and a frame.
          route: AppRoute.SipBankAccountMandateFailed,
        };
      }
      if (context.mandateLookup !== 'missing') {
        return mandateLookupPendingStage();
      }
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
      if (mandateApproved) return postMandateStage(context);
      // A mandate already exists for this order, and core-server refuses to
      // move its bank while one does. Resuming on the account list therefore
      // offered a change that could only 400 — the mandate screen is the one
      // step that can still act on this order.
      return context.mandateLookup === 'error' ||
        context.mandateLookup === 'loading'
        ? mandateLookupPendingStage()
        : mandateInProgressStage();

    case 'consent_pending':
      return postMandateStage(context);

    // The one genuine transient. Consent is in, and core-server places the
    // purchase plan immediately afterwards.
    case 'consent_verified':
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

    // Live, and therefore off the setup journey entirely. The details screen
    // stops asking for a stage here, so this branch exists to keep the policy
    // total: asked about a running SIP it must not answer "Activating", which
    // is what told users with a working SIP that it had not started yet.
    case 'order_placed':
      return {
        stage: 'live',
        state: 'in_progress',
        tone: 'progress',
        label: 'SIP is live',
        subtext: 'Instalments are being debited on schedule.',
        step: SIP_SETUP_STEPS,
        ctaLabel: null,
        route: null,
      };

    // The two statuses that really do end an order. Only here does a fresh SIP
    // become the right answer — everything before this is retried in place.
    //
    // Deliberately silent about *when* it failed. `order_failed` covers two
    // different events: a plan that failed at placement, and a plan that ran,
    // debited, and failed months later — core-server reaches the same status
    // from `order_placed`. "This SIP could not be set up" is true of the first
    // and plainly false of the second, and the second is somebody being told
    // their running SIP never started. The details response carries `status`
    // and nothing else, so the copy has to hold for both until it also carries
    // the `reason` / `failedAt` the backend already persists — at which point
    // this branch splits on `purchase_plan_failed`.
    case 'order_failed':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: 'SIP failed',
        subtext:
          'This SIP is not running and cannot be restarted. Start a new SIP to keep investing.',
        step: 1,
        ctaLabel: 'Start a new SIP',
        route: AppRoute.SipCreate,
      };

    case 'order_cancelled':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: 'SIP cancelled',
        subtext:
          'This investment order was cancelled and can no longer be resumed. Start a new SIP to invest.',
        step: 1,
        ctaLabel: 'Start a new SIP',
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
