import type { SipSetupJourney } from '@/lib/navigation/flow-step-policy';
import {
  AppRoute,
  href,
  routeWithSearchParams,
  type StaticAppRoute,
} from '@/lib/routes';
import type { Href } from 'expo-router';
import { getSipCreationBackHref } from './sip-back-routing';
import { sipSetupRoute } from './sip-order-route';

export function resolveSipSetupBackHref(input: {
  investmentOrderId: string;
  status?: string | null;
  orderUnreadable?: boolean;
  setupJourney?: SipSetupJourney;
}): Href {
  const orderId = input.investmentOrderId.trim();
  if (!orderId) return href(AppRoute.Home);
  if (input.orderUnreadable) return href(AppRoute.Home);

  const locked = getSipCreationBackHref({
    status: input.status,
    investmentOrderId: orderId,
  });
  if (locked) return locked;

  return sipSetupRoute(
    String(href(AppRoute.SipCreate)),
    orderId,
    input.setupJourney,
  );
}

const SIP_SETUP_PREVIOUS_ROUTE: Record<SipSetupBackStep, StaticAppRoute> = {
  readiness: AppRoute.SipCreate,
  address: AppRoute.SipCreate,
  personal: AppRoute.WealthAdditionalDetailsAddress,
  compliance: AppRoute.WealthAdditionalDetails,
  identityKyc: AppRoute.WealthAdditionalDetailsCompliance,
  signature: AppRoute.WealthKycDigilocker,
  consent: AppRoute.WealthKycDigilocker,
  payment: AppRoute.SipConsent,
};

export type SipSetupBackStep =
  | 'readiness'
  | 'address'
  | 'personal'
  | 'compliance'
  | 'identityKyc'
  | 'signature'
  | 'consent'
  | 'payment';

export const SIP_SETUP_RESUME_PARAM = 'from';

export function isSipSetupResumeParam(
  value: string | string[] | undefined,
): boolean {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'back';
}

export function sipSetupStepBackHref(input: {
  step: SipSetupBackStep;
  investmentOrderId: string;
  status?: string | null;
  orderUnreadable?: boolean;
  setupJourney?: SipSetupJourney;
}): Href {
  const orderId = input.investmentOrderId.trim();
  if (!orderId || input.orderUnreadable) return href(AppRoute.Home);

  const locked = getSipCreationBackHref({
    status: input.status,
    investmentOrderId: orderId,
  });
  if (locked) return locked;

  return routeWithSearchParams(
    sipSetupRoute(
      String(href(SIP_SETUP_PREVIOUS_ROUTE[input.step])),
      orderId,
      input.setupJourney,
    ),
    { [SIP_SETUP_RESUME_PARAM]: 'back' },
  );
}

export function sipSetupBackLabel(
  investmentOrderId: string,
  orderUnreadable = false,
): string {
  return investmentOrderId.trim() && !orderUnreadable ? 'Back' : 'Back to home';
}

export const BANK_ADD_ENTRY_PARAM = 'from';

export type BankAddEntry = 'select';

export function parseBankAddEntryParam(
  value: string | string[] | undefined,
): BankAddEntry | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'select' ? 'select' : undefined;
}

export function resolveAddBankBackHref(input: {
  entry: BankAddEntry | undefined;
  investmentOrderId: string;
  status?: string | null;
  orderUnreadable?: boolean;
  setupJourney?: SipSetupJourney;
  selectHref: Href;
}): Href {
  if (
    input.entry === 'select' &&
    input.investmentOrderId.trim() &&
    !input.orderUnreadable
  ) {
    return input.selectHref;
  }
  return resolveSipSetupBackHref({
    investmentOrderId: input.investmentOrderId,
    status: input.status,
    orderUnreadable: input.orderUnreadable,
    setupJourney: input.setupJourney,
  });
}
