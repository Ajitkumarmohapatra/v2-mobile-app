export interface UTMParams {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmId?: string;
  utmTerm?: string;
  utmContent?: string;
  customParam?: string;
  /**
   * Google click identifiers. The backend attribution classifier resolves a
   * lead to Google Ads off these keys and enriches the campaign from them, so
   * they must keep their own names — folding `gclid` into `utmCampaign` hides
   * it from the classifier and breaks Google attribution end to end.
   */
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
}

export interface CreateLeadRequest {
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  mobile: string;
  status?: string | null;
  source?: string | null;
  productInterest?: string | null;
  referralCode?: string | null;
  context?: Record<string, unknown>;
  utm?: UTMParams;
}

/**
 * `source` is deliberately not sendable: the backend derives it from the
 * attribution it classifies, and a client-side guess would overwrite the
 * answer with a worse one.
 */
export type CreateLeadApiRequest = Omit<CreateLeadRequest, 'source'>;

/**
 * `POST /api/v1/leads/install-referrer` — the full, unparsed attribution.
 *
 * The backend classifies the source (meta / google / apple / affiliate /
 * organic) off the raw referrer, decrypts Meta's encrypted `utm_content`, and
 * enriches campaign names from the click id. The parsed `utm` map is a fallback
 * for when no raw referrer exists (iOS, web) and the carrier for the identifiers
 * that never appear in a referrer at all, such as the AdServices token.
 */
export interface CaptureInstallReferrerRequest {
  mobile: string;
  installReferrer?: string | null;
  /**
   * Everything else the app captured — parsed UTM keys, the Play referrer
   * timestamps, `installVersion`, `googlePlayInstant`, the iOS
   * `adServicesToken` — flattened to strings. The backend accepts `utm` as an
   * open record, so new keys ride along without a DTO change; unrecognised ones
   * are ignored by the classifier.
   */
  utm?: Record<string, string> | null;
  platform?: 'ios' | 'android' | 'web';
}

/** Resolved asynchronously by the backend; opaque on the client. */
export type CaptureInstallReferrerResponse = Record<string, unknown>;

export interface LeadResponse extends CreateLeadRequest {
  id: string;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
