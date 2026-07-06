/**
 * Mirrors backend `consent-type.enum` / Consent entity.
 * @see ConsentsController (NestJS)
 */

export enum ConsentType {
  CREDIT_BUREAU = 'CREDIT_BUREAU',
  LOCATION_ACCESS = 'LOCATION_ACCESS',
  PERSONAL_DATA_USAGE = 'PERSONAL_DATA_USAGE',
  EMAIL_MARKETING = 'EMAIL_MARKETING',
  SMS_MARKETING = 'SMS_MARKETING',
  WHATSAPP_MARKETING = 'WHATSAPP_MARKETING',
  IN_APP_PROMOTIONS = 'IN_APP_PROMOTIONS',
  USAGE_ANALYTICS = 'USAGE_ANALYTICS',
  COOKIE_TRACKING = 'COOKIE_TRACKING',
  PROMOTIONAL_COMMUNICATION = 'PROMOTIONAL_COMMUNICATION',

  TERMS_AND_CONDITIONS = 'TERMS_AND_CONDITIONS',
  PRIVACY_POLICY = 'PRIVACY_POLICY',
  GRIEVANCE_SHARING = 'GRIEVANCE_SHARING',
  DATA_SHARING_WITH_LENDING_PARTNERS = 'DATA_SHARING_WITH_LENDING_PARTNERS',
  MUTUAL_FUND_PORTFOLIO = 'MUTUAL_FUND_PORTFOLIO',
  PRODUCT_TERMS = 'PRODUCT_TERMS',
  PARTNER_DATA_SHARING = 'PARTNER_DATA_SHARING',
}

/** Single consent row as returned by GET /consents/:userId */
export interface Consent {
  id: string;
  userId: string;
  ipAddress: string | null;
  type: ConsentType;
  value: boolean;
  consentGivenAt: string;
  consentRevokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/**
 * Body for POST /consents/revoke
 * Matches backend `{ userId, type }` (RevokeConsentDto).
 */
export interface RevokeConsentBody {
  userId: string;
  type: ConsentType;
}

/**
 * Body for POST /consents (bulk update).
 * Backend DTO uses `Record<ConsentType, boolean>`; mobile typically sends a subset
 * of non-mandatory keys only.
 */
export interface BulkUpdateConsentDto {
  userId: string;
  consents: Partial<Record<ConsentType, boolean>>;
}

/** Generic success envelope for list payloads */
export interface ConsentsListResponse {
  success: boolean;
  data: Consent[];
}

/** Consent history row — extend when backend shape is finalized */
export interface ConsentHistoryEntry {
  id: string;
  userId: string;
  type: ConsentType;
  value: boolean;
  ipAddress: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ConsentHistoryResponse {
  success: boolean;
  data: ConsentHistoryEntry[];
}

export interface ConsentMutationMessageResponse {
  success: boolean;
  message: string;
}
