/**
 * Referral resolve + offer types.
 *
 * ⚠️ Both endpoints are MOCKED — not implemented in core-server or the v1 app.
 * See api/mocks/rewards-referrer.get.md and api/mocks/rewards-offer.get.md.
 * Response shapes here are inferred and MUST be re-validated against the real
 * contract before removing the mock.
 */

/** GET /api/v1/rewards/referrer?referral-code= */
export interface ResolveReferrerResponse {
  /** Display name of the referrer, or null when the code is unknown. */
  referrerName: string | null;
  /** Whether the referral code exists and is currently redeemable. */
  valid: boolean;
}

export interface ReferralOffer {
  /** Stable offer id. */
  id: string;
  /** Short headline, e.g. "₹100 on your first SIP". */
  title: string;
  /** Supporting copy for the offer card. */
  description: string;
  /** Optional reward amount in INR, when the offer is monetary. */
  amount?: number | null;
}

/** GET /api/v1/rewards/offer?referral-code= */
export interface ReferralOfferResponse {
  /** The offer tied to the code, or null when none applies. */
  offer: ReferralOffer | null;
}
