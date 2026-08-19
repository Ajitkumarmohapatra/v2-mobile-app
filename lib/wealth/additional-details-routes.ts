import { AppRoute } from '@/lib/routes';
import type { AdditionalDetailsStep } from '@/lib/wealth/additional-details-flow';

/**
 * The one screen map for the additional-details flow.
 *
 * Every screen in the flow forwards with it, so the three of them can never
 * disagree about what comes after what.
 *
 * Both "details are done" outcomes go to the readiness step rather than to the
 * screen the KYC gate named. That step runs `POST /wealth/pre-verification` —
 * the only thing that re-enters core-server's FP onboarding chain now the
 * profile is complete, and therefore the only thing that gets the FP investment
 * account created. It then re-reads the KYC gate itself, on an answer taken
 * *after* that refresh, and routes to KYC or consent from there.
 */
export const ADDITIONAL_DETAILS_STEP_ROUTES: Record<
  AdditionalDetailsStep,
  AppRoute
> = {
  address: AppRoute.WealthAdditionalDetailsAddress,
  personal: AppRoute.WealthAdditionalDetails,
  mcq: AppRoute.WealthAdditionalDetailsCompliance,
  kyc: AppRoute.SipReadiness,
  consent: AppRoute.SipReadiness,
};
