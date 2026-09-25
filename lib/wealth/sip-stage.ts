import { AppRoute } from '@/lib/routes';
import type { MandateLookupState } from '@/lib/wealth/mandate-status';

export type SipStageKey =
  'bank' | 'mandate' | 'consent' | 'payment' | 'activating' | 'live' | 'failed';

export type SipStageState = 'action_required' | 'in_progress' | 'failed';
export type SipStageTone = 'action' | 'progress' | 'danger';

export interface SipStageModel {
  stage: SipStageKey;
  state: SipStageState;
  tone: SipStageTone;
  label: string;
  subtext: string;
  step: number;
  ctaLabel: string | null;
  route: SipResumeRoute | null;
}

export type SipResumeRoute =
  | AppRoute.SipBankAccountSelect
  | AppRoute.SipBankAccountMandate
  | AppRoute.SipBankAccountMandateFailed
  | AppRoute.WealthAdditionalDetailsCompliance
  | AppRoute.SipReadiness
  | AppRoute.WealthKycDigilocker
  | AppRoute.SipConsent
  | AppRoute.SipPayment
  | AppRoute.SipCreate;

export interface InvestmentReadiness {
  additionalDetailsComplete: boolean | null;
  kycNeeded?: boolean | null;
}

export interface SipStageContext {
  mandateLookup?: MandateLookupState;
  mandateStatus?: string | null;
  additionalDetailsComplete?: boolean | null;
  kycNeeded?: boolean | null;
  isSip?: boolean;
}

export const SIP_SETUP_STEPS = 4;

const STAGE_COPY = {
  sip: {
    amountSelected: 'Your amount is saved. Link a bank to set up auto-debit.',
    verificationReady:
      'Mandate approved. Complete the remaining checks to start this SIP.',
    verificationResolving:
      'AutoPay is approved. We are checking what remains for this SIP.',
    mandateLookupLabel: 'Checking AutoPay',
    mandateLookupText:
      'We are checking the current mandate before resuming this SIP.',
    mandateMissingLabel: 'Approve auto-debit',
    mandateMissingText:
      'Approve the mandate once so instalments can be debited automatically.',
    mandateMissingAction: 'Approve mandate',
    activatingLabel: 'Activating',
    activatingText:
      'Everything is done. This SIP goes live once the exchange confirms it.',
    activatingAction: null,
    activatingRoute: null,
    liveLabel: 'SIP is live',
    liveText: 'Instalments are being debited on schedule.',
    paymentExpiredLabel: 'Payment window closed',
    paymentExpiredText:
      'The window for this order closed before a payment went through. Nothing was invested — start a new SIP to invest.',
    failedLabel: 'SIP failed',
    failedText:
      'This SIP is not running and cannot be restarted. Start a new SIP to keep investing.',
    cancelledLabel: 'SIP cancelled',
    cancelledText:
      'This investment order was cancelled and can no longer be resumed. Start a new SIP to invest.',
    restartAction: 'Start a new SIP',
    defaultText: 'This SIP is still being set up.',
  },
  oneTime: {
    amountSelected:
      'Your amount is saved. Link the bank account you will pay from.',
    verificationReady: 'Complete the remaining checks to place this order.',
    verificationResolving: 'We are checking what remains for this order.',
    mandateLookupLabel: 'Checking your order',
    mandateLookupText:
      'We are checking where this order stands before resuming it.',
    mandateMissingLabel: 'Complete your setup',
    mandateMissingText:
      'Your bank is linked. Complete the remaining checks to place this order.',
    mandateMissingAction: 'Continue setup',
    activatingLabel: 'Getting payment ready',
    activatingText:
      'Your consent is in. We are getting this order ready for payment.',
    activatingAction: 'Continue to payment',
    activatingRoute: AppRoute.SipPayment,
    liveLabel: 'Order placed',
    liveText: 'Your payment is in and this order is with the fund house.',
    paymentExpiredLabel: 'Payment window closed',
    paymentExpiredText:
      'The window for this order closed before a payment went through. Nothing was invested — start a new investment to invest.',
    failedLabel: 'Order failed',
    failedText:
      'This order could not be placed and cannot be restarted. Start a new investment to keep investing.',
    cancelledLabel: 'Order cancelled',
    cancelledText:
      'This investment order was cancelled and can no longer be resumed. Start a new investment to invest.',
    restartAction: 'Start a new investment',
    defaultText: 'This order is still being set up.',
  },
} as const;

type StageCopy = (typeof STAGE_COPY)[keyof typeof STAGE_COPY];

function normalize(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function mandateApproved(status: string | null | undefined): boolean {
  return ['approved', 'success', 'active'].includes(normalize(status));
}

export function resolveVerificationRoute(
  readiness: InvestmentReadiness,
): SipResumeRoute | null {
  if (readiness.additionalDetailsComplete == null) return null;
  return readiness.additionalDetailsComplete
    ? AppRoute.SipReadiness
    : AppRoute.WealthAdditionalDetailsCompliance;
}

function stageContext(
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

function verificationStage(
  context: SipStageContext,
  copy: StageCopy,
): SipStageModel {
  const route = resolveVerificationRoute({
    additionalDetailsComplete: context.additionalDetailsComplete ?? null,
    kycNeeded: context.kycNeeded ?? null,
  });
  return {
    stage: 'consent',
    state: route ? 'action_required' : 'in_progress',
    tone: route ? 'action' : 'progress',
    label: route ? 'Finish verification' : 'Resolving next step',
    subtext: route ? copy.verificationReady : copy.verificationResolving,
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

function mandateLookupStage(copy: StageCopy): SipStageModel {
  return {
    stage: 'mandate',
    state: 'in_progress',
    tone: 'progress',
    label: copy.mandateLookupLabel,
    subtext: copy.mandateLookupText,
    step: 2,
    ctaLabel: null,
    route: null,
  };
}

function failedMandateStage(): SipStageModel {
  return {
    stage: 'mandate',
    state: 'action_required',
    tone: 'danger',
    label: 'AutoPay was not approved',
    subtext:
      'Your bank declined the auto-debit mandate. This SIP is still open — try AutoPay again, with this bank or another one.',
    step: 2,
    ctaLabel: 'Retry AutoPay',
    route: AppRoute.SipBankAccountMandateFailed,
  };
}

export function getSipStageModel(
  status: string | null | undefined,
  contextOrMandateStatus?: SipStageContext | string | null,
): SipStageModel {
  const context = stageContext(contextOrMandateStatus);
  const isSip = context.isSip !== false;
  const copy = isSip ? STAGE_COPY.sip : STAGE_COPY.oneTime;
  const approved =
    context.mandateLookup === 'approved' ||
    mandateApproved(context.mandateStatus);

  switch (normalize(status)) {
    case 'amount_selected':
      return {
        stage: 'bank',
        state: 'action_required',
        tone: 'action',
        label: 'Add a bank account',
        subtext: copy.amountSelected,
        step: 1,
        ctaLabel: 'Add bank account',
        route: AppRoute.SipBankAccountSelect,
      };

    case 'bank_linked':
      if (!isSip || approved) return verificationStage(context, copy);
      if (context.mandateLookup === 'locked') return mandateInProgressStage();
      if (context.mandateLookup === 'failed') return failedMandateStage();
      if (context.mandateLookup !== 'missing') return mandateLookupStage(copy);
      return {
        stage: 'mandate',
        state: 'action_required',
        tone: 'action',
        label: copy.mandateMissingLabel,
        subtext: copy.mandateMissingText,
        step: 2,
        ctaLabel: copy.mandateMissingAction,
        route: AppRoute.SipBankAccountSelect,
      };

    case 'mandate_pending':
      if (approved) return verificationStage(context, copy);
      if (
        context.mandateLookup === 'error' ||
        context.mandateLookup === 'loading'
      ) {
        return mandateLookupStage(copy);
      }
      return mandateInProgressStage();

    case 'consent_pending':
      return verificationStage(context, copy);

    case 'awaiting_kyc_approval':
      if (context.kycNeeded === true) {
        return {
          stage: 'consent',
          state: 'action_required',
          tone: 'action',
          label: 'Complete your KYC',
          subtext: 'Complete KYC so we can process this order after approval.',
          step: 3,
          ctaLabel: 'Complete KYC',
          route: AppRoute.WealthKycDigilocker,
        };
      }
      return {
        stage: 'activating',
        state: 'in_progress',
        tone: 'progress',
        label: 'Waiting for KYC approval',
        subtext: isSip
          ? 'We will start this SIP once your KYC is approved.'
          : 'Once your KYC is approved, return here to complete payment.',
        step: SIP_SETUP_STEPS,
        ctaLabel: null,
        route: null,
      };

    case 'consent_verified':
      return {
        stage: 'activating',
        state: 'in_progress',
        tone: 'progress',
        label: copy.activatingLabel,
        subtext: copy.activatingText,
        step: 4,
        ctaLabel: copy.activatingAction,
        route: copy.activatingRoute,
      };

    case 'payment_pending':
      return {
        stage: 'payment',
        state: 'action_required',
        tone: 'action',
        label: 'Complete your payment',
        subtext: 'Your order is ready — pay to place it with the fund house.',
        step: SIP_SETUP_STEPS,
        ctaLabel: 'Complete payment',
        route: AppRoute.SipPayment,
      };

    case 'order_placed':
      return {
        stage: 'live',
        state: 'in_progress',
        tone: 'progress',
        label: copy.liveLabel,
        subtext: copy.liveText,
        step: SIP_SETUP_STEPS,
        ctaLabel: null,
        route: null,
      };

    case 'payment_expired':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: copy.paymentExpiredLabel,
        subtext: copy.paymentExpiredText,
        step: SIP_SETUP_STEPS,
        ctaLabel: copy.restartAction,
        route: AppRoute.SipCreate,
      };

    case 'order_failed':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: copy.failedLabel,
        subtext: copy.failedText,
        step: 1,
        ctaLabel: copy.restartAction,
        route: AppRoute.SipCreate,
      };

    case 'order_cancelled':
      return {
        stage: 'failed',
        state: 'failed',
        tone: 'danger',
        label: copy.cancelledLabel,
        subtext: copy.cancelledText,
        step: 1,
        ctaLabel: copy.restartAction,
        route: AppRoute.SipCreate,
      };

    default:
      return {
        stage: 'activating',
        state: 'in_progress',
        tone: 'progress',
        label: 'In progress',
        subtext: copy.defaultText,
        step: 1,
        ctaLabel: null,
        route: null,
      };
  }
}
