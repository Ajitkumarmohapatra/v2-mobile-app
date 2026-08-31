import {
  AppRoute,
  href,
  routeWithSearchParams,
  type StaticAppRoute,
} from '@/lib/routes';
import type { Href } from 'expo-router';
import { getSipCreationBackHref } from './sip-back-routing';
import { sipInvestmentOrderRoute } from './sip-order-route';

/**
 * Where Back goes from a bank-setup screen, for both flows.
 *
 * One rule, because the two entry paths disagree about what is behind the user
 * and neither can be popped to safely:
 *
 *   - onboarding enters bank setup with `replace`, so the account list the user
 *     is "going back" to has never been on the stack. `dismissTo` on a route
 *     that is not there does not go back at all — React Navigation replaces the
 *     current screen with it — so Back walked users *forward* into a screen they
 *     had not reached, one step deeper into the flow they were leaving.
 *   - Home is not the answer either: the onboarding gate resolves an unfinished
 *     user straight back to this step, so Back bounced and looked broken.
 *
 * The amount screen is the honest previous step in both flows, and it is the
 * one screen that can still change something about an order at this stage. It
 * always travels with the order's own id, so nothing is lost by going there.
 *
 * Past `amount_selected` the order is locked for edits (core-server rejects
 * them with `ORDER_SETUP_LOCKED`), so its details page is the only place Back
 * can lead — see `getSipCreationBackHref`.
 *
 * `orderUnreadable` is the one case neither of those answers. Every screen that
 * Back could lead to reads the same order back by ID, so once that read has
 * failed, routing Back into one of them only hands the user a second copy of
 * the same error. Worse, an unknown status reads as "not locked" — a safe
 * reading when deciding whether to *allow* an edit, and the wrong one when
 * deciding where Back goes — so without this the amount screen would take the
 * press, fail the same read, and bounce on to the details page to fail it a
 * third time. Home is the only destination that does not depend on the order.
 */
export function resolveSipSetupBackHref(input: {
  investmentOrderId: string;
  /** The order's status, when it has been read. */
  status?: string | null;
  /** The order's own read failed, so no order-scoped screen can serve Back. */
  orderUnreadable?: boolean;
}): Href {
  const orderId = input.investmentOrderId.trim();
  // Bank setup entered without an order (the LAMF hand-off) has no SIP to
  // return to, and Home is then a real destination rather than a bounce.
  if (!orderId) return href(AppRoute.Home);
  if (input.orderUnreadable) return href(AppRoute.Home);

  const locked = getSipCreationBackHref({
    status: input.status,
    investmentOrderId: orderId,
  });
  if (locked) return locked;

  return sipInvestmentOrderRoute(String(href(AppRoute.SipCreate)), orderId);
}

/**
 * The setup screens that have a step behind them, and what that step is.
 *
 * Every one of these used to name Home. Home is not behind any of them — it is
 * where the flow *started*, several steps back — so filling in a page of
 * compliance answers and pressing Back threw the whole run away. The chain is
 * the order the readiness gate walks (`resolveNextScreen`): amount → address
 * → personal → compliance → identity KYC → consent, with signature and the
 * DigiLocker web view pushed off the KYC step.
 *
 * Only reached when the order is still `amount_selected`. Past that it is
 * locked, and {@link getSipCreationBackHref} sends Back to the order's own
 * details page instead — see {@link sipSetupStepBackHref}.
 */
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

/**
 * Marks a setup screen as having been *returned to* rather than advanced into.
 *
 * The KYC screen forwards itself to consent the moment it reads a complete
 * verification, which is exactly the state a user pressing Back from consent
 * arrives in — so without this the two bounce off each other and Back does
 * nothing. Same shape and same reason as the signup flow's `from` marker.
 */
export const SIP_SETUP_RESUME_PARAM = 'from';

export function isSipSetupResumeParam(
  value: string | string[] | undefined,
): boolean {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'back';
}

/**
 * Where Back goes from a screen inside SIP setup.
 *
 * The locked and unreadable answers are unchanged and still win: an order past
 * `amount_selected` belongs on its details page whatever step the user is
 * standing on, and an order that could not be read belongs on Home. The step
 * chain only decides the case those two do not cover — a setup still in
 * progress, where the previous screen is a real place the user just came from.
 */
export function sipSetupStepBackHref(input: {
  step: SipSetupBackStep;
  investmentOrderId: string;
  /** The order's status, when it has been read. */
  status?: string | null;
  /** The order's own read failed, so no order-scoped screen can serve Back. */
  orderUnreadable?: boolean;
}): Href {
  const orderId = input.investmentOrderId.trim();
  if (!orderId || input.orderUnreadable) return href(AppRoute.Home);

  const locked = getSipCreationBackHref({
    status: input.status,
    investmentOrderId: orderId,
  });
  if (locked) return locked;

  return routeWithSearchParams(
    sipInvestmentOrderRoute(
      String(href(SIP_SETUP_PREVIOUS_ROUTE[input.step])),
      orderId,
    ),
    { [SIP_SETUP_RESUME_PARAM]: 'back' },
  );
}

/** Label for the secondary "leave this step" action, matching the target. */
export function sipSetupBackLabel(
  investmentOrderId: string,
  orderUnreadable = false,
): string {
  return investmentOrderId.trim() && !orderUnreadable ? 'Back' : 'Back to home';
}

/**
 * Which screen sent the user to add a bank account.
 *
 * Add-bank is reached two ways — pushed from the account list, or replaced into
 * by onboarding — and Back belongs in a different place for each. The screen
 * cannot tell them apart on its own (onboarding leaves no stack to inspect), so
 * the caller that pushes says where it came from and Back reads it. Same shape
 * as the signup flow's own `from` marker.
 */
export const BANK_ADD_ENTRY_PARAM = 'from';

export type BankAddEntry = 'select';

export function parseBankAddEntryParam(
  value: string | string[] | undefined,
): BankAddEntry | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'select' ? 'select' : undefined;
}

/**
 * Back from the add-bank screen.
 *
 * Pushed from the account list, Back is that list — it is genuinely behind the
 * user, and returning to it keeps the selection they were making. Anything
 * else falls through to the flow's own previous step.
 */
export function resolveAddBankBackHref(input: {
  entry: BankAddEntry | undefined;
  investmentOrderId: string;
  status?: string | null;
  orderUnreadable?: boolean;
  /** The account-list route for this order, already carrying its id. */
  selectHref: Href;
}): Href {
  // The list reads the same order this screen just failed to read, so a failed
  // read overrides even a genuine push-entry: returning there would only show
  // the user the same error one screen along.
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
  });
}
