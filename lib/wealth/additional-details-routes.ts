import { AppRoute } from '@/lib/routes';
import type { AdditionalDetailsStep } from '@/lib/wealth/additional-details-flow';

export const ADDITIONAL_DETAILS_STEP_ROUTES: Record<
  AdditionalDetailsStep,
  AppRoute
> = {
  personal: AppRoute.WealthAdditionalDetails,
  mcq: AppRoute.WealthAdditionalDetailsCompliance,
  kyc: AppRoute.SipReadiness,
  consent: AppRoute.SipReadiness,
};
