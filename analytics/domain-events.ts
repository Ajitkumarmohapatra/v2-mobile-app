/**
 * Backend domain event names — an exact mirror of `EventName` in
 * `core-server/src/events/event-name.enum.ts`.
 *
 * WHY THIS FILE EXISTS
 *
 * A domain event that the backend emits and the app also reports must use the
 * *same* name on both sides, or the two copies land in analytics as two
 * unrelated events and every funnel built on them is wrong. Before this file,
 * the app re-declared those names as free-standing string literals, and four
 * had already drifted:
 *
 *   'LEAD_CREATED'                    → the enum KEY; the wire value is 'lead.created'
 *   'ONBOARDING_MOBILE_VERIFIED'      → wire value is 'onboarding.mobile_verified'
 *   'BANK_ACCOUNT_VERIFIED'           → wire value is 'bank_account.verified'
 *   'USER_PAN_VERIFICATION_COMPLETED' → no such backend event at all
 *
 * THE TRAP THIS AVOIDS
 *
 * 29 of the 146 members have `KEY !== value`. The name that goes on the wire is
 * always the VALUE. Referring to `DomainEventName.LEAD_CREATED` gets that right
 * automatically; typing the string by hand gets it wrong 29 times out of 146.
 *
 * KEEPING IT IN SYNC
 *
 * This is a hand-maintained copy, deliberately — it is committed, reviewable,
 * and diffable, and it does not make the mobile build depend on the backend
 * repo being checked out next to it. `tests/analytics/domain-events.test.ts`
 * reads the backend enum when core-server is present beside this repo and fails
 * on any divergence, so the copy cannot silently rot. When the backend adds an
 * event, copy the member across verbatim — key AND value, unchanged.
 *
 * Members below are byte-identical to the backend enum, in its order.
 */
export enum DomainEventName {
  CAS_READY = 'cas.ready',
  CAS_FETCH_FAILED = 'cas.fetch_failed',
  DISBURSEMENT_INITIATED = 'disbursement.initiated',
  ELIGIBILITY_CHECK_COMPLETED = 'eligibility.check_completed',
  BAJAJ_AGREEMENT_WEBHOOK_RECEIVED = 'bajaj.agreement_webhook_received',
  BAJAJ_AGREEMENT_GENERATED = 'bajaj.agreement_generated',
  BAJAJ_AGREEMENT_SIGNED = 'bajaj.agreement_signed',
  BAJAJ_AGREEMENT_FAILED = 'bajaj.agreement_failed',
  BAJAJ_AGREEMENT_ACCEPTANCE_PENDING = 'bajaj.agreement_acceptance_pending',
  BAJAJ_MANDATE_WEBHOOK_RECEIVED = 'bajaj.mandate_webhook_received',
  BAJAJ_MANDATE_FINISHED = 'bajaj.mandate_finished',
  BAJAJ_MANDATE_FAILED = 'bajaj.mandate_failed',
  BAJAJ_DISBURSEMENT_UTR_RECEIVED = 'bajaj.disbursement_utr_received',
  QR_ANALYTICS_TRACKED = 'qr.analytics_tracked',
  LEAD_CREATED = 'lead.created',
  ONBOARDING_MOBILE_VERIFIED = 'onboarding.mobile_verified',
  /** Email verification OTP requested by the user */
  EMAIL_VERIFICATION_INITIATED = 'email_verification_initiated',
  EMAIL_VERIFICATION_FAILED = 'EMAIL_VERIFICATION_FAILED',
  ONBOARDING_EMAIL_VERIFIED = 'ONBOARDING_EMAIL_VERIFIED',
  ONBOARDING_LAMF_PAN_VERIFIED = 'onboarding.lamf_pan_verified',
  ONBOARDING_LAMF_PORTFOLIO_FETCH_INITIATED = 'onboarding.lamf_portfolio_fetch_initiated',
  ONBOARDING_LAMF_PORTFOLIO_FETCHED = 'onboarding.lamf_portfolio_fetched',
  ONBOARDING_LAMF_PORTFOLIO_FETCH_FAILED = 'onboarding.lamf_portfolio_fetch_failed',
  ONBOARDING_LAMF_CHECK_SERVICABILITY = 'onboarding.lamf_check_servicability',
  PORTFOLIO_V2_NORMALIZED = 'portfolio_v2.normalized',
  PORTFOLIO_OTP_VERIFIED = 'portfolio.otp_verified',
  LENDER_RULES_UPDATED = 'lender.rules_updated',
  MF_PORTFOLIO_HOLDINGS_FETCHED = 'mf_portfolio_holdings_fetched',
  LAMF_ELIGIBILITY_COMPUTED = 'lamf.eligibility_computed',
  BANK_ACCOUNT_VERIFIED = 'bank_account.verified',
  /** Decentro reverse penny drop succeeded; payer bank details captured */
  DECENTRO_RPD_SUCCEEDED = 'decentro.rpd_succeeded',
  // ---- User & Profile ----
  /** New user record created in the system */
  USER_CREATED = 'USER_CREATED',
  /** User edited one or more profile fields */
  USER_PROFILE_UPDATED = 'USER_PROFILE_UPDATED',
  /** User lifecycle status transitioned to a new state */
  USER_STATUS_CHANGED = 'USER_STATUS_CHANGED',
  /** PAN or mobile context attached/updated on the user */
  USER_CONTEXT_UPDATE = 'USER_CONTEXT_UPDATE',
  /** User address fields were updated */
  USER_ADDRESS_UPDATED = 'USER_ADDRESS_UPDATED',
  /** Extra KYC/profile details submitted by the user */
  USER_ADDITIONAL_DETAIL_UPDATED = 'USER_ADDITIONAL_DETAIL_UPDATED',
  /** Core onboarding details (DOB, gender, location) submitted */
  USER_BASIC_DETAILS_SUBMITTED = 'USER_BASIC_DETAILS_SUBMITTED',
  /** PAN verification request sent to Decentro */
  USER_PAN_VERIFICATION_INITIATED = 'USER_PAN_VERIFICATION_INITIATED',
  /** PAN successfully validated against Decentro + SLDC */
  USER_PAN_VERIFIED = 'USER_PAN_VERIFIED',
  /** PAN verification attempt failed */
  USER_PAN_VERIFICATION_FAILED = 'USER_PAN_VERIFICATION_FAILED',
  /** A new bank account was added to the user */
  USER_BANK_ACCOUNT_CREATED = 'USER_BANK_ACCOUNT_CREATED',
  /** User selected a bank account for a loan/transaction */
  USER_BANK_ACCOUNT_SELECTED = 'USER_BANK_ACCOUNT_SELECTED',
  /** One or more nominees added to the user */
  USER_NOMINEE_CREATED = 'USER_NOMINEE_CREATED',
  /** User moved to REJECTED terminal state */
  USER_REJECTED = 'USER_REJECTED',
  /** User moved to ON_HOLD state */
  USER_ON_HOLD = 'USER_ON_HOLD',
  /** Any persisted change to the user record (generic side-effect hook) */
  USER_UPDATED = 'USER_UPDATED',

  // ---- Wealth Onboarding (FP) ----
  /** Investor profile created on Fintech Primitives */
  WEALTH_INVESTOR_PROFILE_CREATED = 'WEALTH_INVESTOR_PROFILE_CREATED',
  /** Investment account created on Fintech Primitives */
  WEALTH_INVESTMENT_ACCOUNT_CREATED = 'WEALTH_INVESTMENT_ACCOUNT_CREATED',
  /** Pre-verification flow initiated for the investor */
  WEALTH_PRE_VERIFICATION_TRIGGERED = 'WEALTH_PRE_VERIFICATION_TRIGGERED',
  /** Investor readiness marked VERIFIED */
  WEALTH_PRE_VERIFICATION_COMPLETED = 'WEALTH_PRE_VERIFICATION_COMPLETED',
  /** One or more pre-verification fields failed */
  WEALTH_PRE_VERIFICATION_FAILED = 'WEALTH_PRE_VERIFICATION_FAILED',
  /** All investor readiness checks passed */
  WEALTH_READINESS_VERIFIED = 'WEALTH_READINESS_VERIFIED',
  /** Name field verification passed */
  WEALTH_NAME_VERIFICATION_COMPLETED = 'WEALTH_NAME_VERIFICATION_COMPLETED',
  /** Date-of-birth field verification passed */
  WEALTH_DOB_VERIFICATION_COMPLETED = 'WEALTH_DOB_VERIFICATION_COMPLETED',
  /** PAN field verification passed on FP */
  WEALTH_PAN_VERIFICATION_COMPLETED = 'WEALTH_PAN_VERIFICATION_COMPLETED',
  /** Bank field verification passed on FP */
  WEALTH_BANK_VERIFICATION_COMPLETED = 'WEALTH_BANK_VERIFICATION_COMPLETED',

  /** Wealth additional details are incomplete; one or more fields still pending */
  WEALTH_ADDITIONAL_DETAILS_PENDING = 'WEALTH_ADDITIONAL_DETAILS_PENDING',
  /** All wealth additional details have been submitted by the user */
  WEALTH_ADDITIONAL_DETAILS_SUBMITTED = 'WEALTH_ADDITIONAL_DETAILS_SUBMITTED',

  // ---- Wealth KYC (FP) ----
  /** New KYC session created on FP */
  WEALTH_KYC_INITIATED = 'WEALTH_KYC_INITIATED',
  /** Existing KYC session resumed by the user */
  WEALTH_KYC_RESUMED = 'WEALTH_KYC_RESUMED',
  /** User uploaded a signature file for KYC */
  WEALTH_KYC_SIGNATURE_UPLOADED = 'WEALTH_KYC_SIGNATURE_UPLOADED',
  /** DigiLocker redirect URL generated for KYC */
  WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED = 'WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED',
  /** DigiLocker callback processed for KYC */
  WEALTH_KYC_DIGILOCKER_CALLBACK_RECEIVED = 'WEALTH_KYC_DIGILOCKER_CALLBACK_RECEIVED',
  /** eSign redirect URL generated for KYC */
  WEALTH_KYC_ESIGN_REDIRECT_GENERATED = 'WEALTH_KYC_ESIGN_REDIRECT_GENERATED',
  /** eSign callback processed for KYC */
  WEALTH_KYC_ESIGN_CALLBACK_RECEIVED = 'WEALTH_KYC_ESIGN_CALLBACK_RECEIVED',
  /** KYC submitted for review on FP */
  WEALTH_KYC_SUBMITTED = 'WEALTH_KYC_SUBMITTED',
  /** KYC approved */
  WEALTH_KYC_SUCCESSFUL = 'WEALTH_KYC_SUCCESSFUL',
  /** KYC rejected */
  WEALTH_KYC_REJECTED = 'WEALTH_KYC_REJECTED',
  /** KYC session expired (3-day limit) */
  WEALTH_KYC_EXPIRED = 'WEALTH_KYC_EXPIRED',
  /** KYC evaluation check performed */
  WEALTH_KYC_EVALUATION_COMPLETED = 'WEALTH_KYC_EVALUATION_COMPLETED',

  // ---- Investment Order (SIP) ----
  /** User selected SIP amount and frequency */
  WEALTH_INVESTMENT_AMOUNT_SELECTED = 'WEALTH_INVESTMENT_AMOUNT_SELECTED',
  /** Bank account linked to an investment order */
  WEALTH_INVESTMENT_BANK_LINKED = 'WEALTH_INVESTMENT_BANK_LINKED',
  /** A new investment order was created */
  WEALTH_INVESTMENT_ORDER_CREATED = 'WEALTH_INVESTMENT_ORDER_CREATED',
  /** Existing investment order upserted/edited */
  WEALTH_INVESTMENT_ORDER_UPDATED = 'WEALTH_INVESTMENT_ORDER_UPDATED',
  /** Investment order status moved to ORDER_PLACED */
  WEALTH_INVESTMENT_ORDER_PLACED = 'WEALTH_INVESTMENT_ORDER_PLACED',
  /** Investment order status moved to ORDER_ACTIVE */
  WEALTH_INVESTMENT_ORDER_ACTIVE = 'WEALTH_INVESTMENT_ORDER_ACTIVE',
  /** Investment order status moved to ORDER_FAILED */
  WEALTH_INVESTMENT_ORDER_FAILED = 'WEALTH_INVESTMENT_ORDER_FAILED',
  /** Investment order status moved to ORDER_PAUSED */
  WEALTH_INVESTMENT_ORDER_PAUSED = 'WEALTH_INVESTMENT_ORDER_PAUSED',
  /** Investment order cancelled by the user */
  WEALTH_INVESTMENT_ORDER_CANCELLED = 'WEALTH_INVESTMENT_ORDER_CANCELLED',
  /** SIP order still in ORDER_PLACED 7 days after creation — the user stayed with it */
  WEALTH_INVESTMENT_ORDER_SUSTAINED = 'WEALTH_INVESTMENT_ORDER_SUSTAINED',
  /** Investment order status was persisted — carries the transition for enrichment/fan-out */
  WEALTH_INVESTMENT_ORDER_STATUS_CHANGED = 'WEALTH_INVESTMENT_ORDER_STATUS_CHANGED',
  /** User signed up but has no investment order in ORDER_PLACED or ORDER_CANCELLED */
  WEALTH_SIGNUP_WITHOUT_SIP = 'WEALTH_SIGNUP_WITHOUT_SIP',

  // ---- Wealth Mandate (FP/Cybrilla) ----
  /** Mandate created on FP */
  WEALTH_MANDATE_CREATED = 'WEALTH_MANDATE_CREATED',
  /** Mandate authorization URL generated */
  WEALTH_MANDATE_URL_GENERATED = 'WEALTH_MANDATE_URL_GENERATED',
  /** Mandate submitted for authorization */
  WEALTH_MANDATE_SUBMITTED = 'WEALTH_MANDATE_SUBMITTED',
  /** Mandate approved */
  WEALTH_MANDATE_APPROVED = 'WEALTH_MANDATE_APPROVED',
  /** Mandate rejected */
  WEALTH_MANDATE_REJECTED = 'WEALTH_MANDATE_REJECTED',
  /** Mandate cancelled */
  WEALTH_MANDATE_CANCELLED = 'WEALTH_MANDATE_CANCELLED',
  /** Mandate payment webhook received */
  WEALTH_MANDATE_PAYMENT_CALLBACK_RECEIVED = 'WEALTH_MANDATE_PAYMENT_CALLBACK_RECEIVED',
  /** Mandate status synced from FP API */
  WEALTH_MANDATE_STATUS_SYNCED = 'WEALTH_MANDATE_STATUS_SYNCED',

  // ---- SIP Consent ----
  /** SIP consent OTP sent to the user */
  WEALTH_SIP_CONSENT_OTP_TRIGGERED = 'WEALTH_SIP_CONSENT_OTP_TRIGGERED',
  /** SIP consent OTP verified */
  WEALTH_SIP_CONSENT_OTP_VERIFIED = 'WEALTH_SIP_CONSENT_OTP_VERIFIED',
  /** SIP consent OTP verification failed */
  WEALTH_SIP_CONSENT_OTP_FAILED = 'WEALTH_SIP_CONSENT_OTP_FAILED',
  /** Purchase plan created on FP */
  WEALTH_PURCHASE_PLAN_CREATED = 'WEALTH_PURCHASE_PLAN_CREATED',
  /** Purchase plan moved to CONFIRMED */
  WEALTH_PURCHASE_PLAN_CONFIRMED = 'WEALTH_PURCHASE_PLAN_CONFIRMED',
  /** Purchase plan moved to SUBMITTED */
  WEALTH_PURCHASE_PLAN_SUBMITTED = 'WEALTH_PURCHASE_PLAN_SUBMITTED',
  /** Purchase plan moved to REVIEW_COMPLETED */
  WEALTH_PURCHASE_PLAN_REVIEW_COMPLETED = 'WEALTH_PURCHASE_PLAN_REVIEW_COMPLETED',
  /** Purchase plan moved to ACTIVE */
  WEALTH_PURCHASE_PLAN_ACTIVE = 'WEALTH_PURCHASE_PLAN_ACTIVE',
  /** Purchase plan moved to FAILED */
  WEALTH_PURCHASE_PLAN_FAILED = 'WEALTH_PURCHASE_PLAN_FAILED',
  /** Purchase plan moved to CANCELLED */
  WEALTH_PURCHASE_PLAN_CANCELLED = 'WEALTH_PURCHASE_PLAN_CANCELLED',

  // ---- Wealth Payment ----
  /** Payment redirect URL generated */
  WEALTH_PAYMENT_URL_GENERATED = 'WEALTH_PAYMENT_URL_GENERATED',
  /** Payment status moved to INITIATED */
  WEALTH_PAYMENT_INITIATED = 'WEALTH_PAYMENT_INITIATED',
  /** Payment status moved to SUCCESS */
  WEALTH_PAYMENT_SUCCESS = 'WEALTH_PAYMENT_SUCCESS',
  /** Payment status moved to FAILED */
  WEALTH_PAYMENT_FAILED = 'WEALTH_PAYMENT_FAILED',
  /** Payment callback webhook received */
  WEALTH_PAYMENT_CALLBACK_RECEIVED = 'WEALTH_PAYMENT_CALLBACK_RECEIVED',
  /** Payment status polled from provider */
  WEALTH_PAYMENT_STATUS_CHECKED = 'WEALTH_PAYMENT_STATUS_CHECKED',

  // ---- Redemption ----
  /** Max/min redemption amounts fetched */
  WEALTH_REDEMPTION_INFO_FETCHED = 'WEALTH_REDEMPTION_INFO_FETCHED',
  /** Redemption consent OTP triggered */
  WEALTH_REDEMPTION_CONSENT_OTP_TRIGGERED = 'WEALTH_REDEMPTION_CONSENT_OTP_TRIGGERED',
  /** Redemption consent OTP verified */
  WEALTH_REDEMPTION_CONSENT_VERIFIED = 'WEALTH_REDEMPTION_CONSENT_VERIFIED',
  /** Redemption consent OTP failed */
  WEALTH_REDEMPTION_CONSENT_FAILED = 'WEALTH_REDEMPTION_CONSENT_FAILED',
  /** Redemption order created on FP */
  WEALTH_REDEMPTION_ORDER_CREATED = 'WEALTH_REDEMPTION_ORDER_CREATED',
  /** Redemption order status moved to PENDING */
  WEALTH_REDEMPTION_ORDER_PENDING = 'WEALTH_REDEMPTION_ORDER_PENDING',
  /** Redemption order status moved to SUBMITTED */
  WEALTH_REDEMPTION_ORDER_SUBMITTED = 'WEALTH_REDEMPTION_ORDER_SUBMITTED',
  /** Redemption order status moved to SUCCESSFUL */
  WEALTH_REDEMPTION_ORDER_SUCCESSFUL = 'WEALTH_REDEMPTION_ORDER_SUCCESSFUL',
  /** Redemption order status moved to FAILED */
  WEALTH_REDEMPTION_ORDER_FAILED = 'WEALTH_REDEMPTION_ORDER_FAILED',
  /** Redemption order status moved to CANCELLED */
  WEALTH_REDEMPTION_ORDER_CANCELLED = 'WEALTH_REDEMPTION_ORDER_CANCELLED',
  /** Redemption order status moved to REVERSED */
  WEALTH_REDEMPTION_ORDER_REVERSED = 'WEALTH_REDEMPTION_ORDER_REVERSED',

  // ---- SIP Pause/Resume ----
  /** SIP pause OTP triggered */
  WEALTH_SIP_PAUSE_OTP_TRIGGERED = 'WEALTH_SIP_PAUSE_OTP_TRIGGERED',
  /** SIP pause confirmed with OTP */
  WEALTH_SIP_PAUSE_CONFIRMED = 'WEALTH_SIP_PAUSE_CONFIRMED',
  /** SIP pause attempt failed */
  WEALTH_SIP_PAUSE_FAILED = 'WEALTH_SIP_PAUSE_FAILED',
  /** SIP resume date scheduled */
  WEALTH_SIP_RESUME_SCHEDULED = 'WEALTH_SIP_RESUME_SCHEDULED',
  /** SIP resumed via cron or manual action */
  WEALTH_SIP_RESUME_EXECUTED = 'WEALTH_SIP_RESUME_EXECUTED',
  /** SIP resume failed due to missing prerequisites */
  WEALTH_SIP_RESUME_FAILED = 'WEALTH_SIP_RESUME_FAILED',

  // ---- Wealth Journey ----
  /** Wealth journey status evaluated */
  WEALTH_JOURNEY_STATUS_RESOLVED = 'WEALTH_JOURNEY_STATUS_RESOLVED',
  /** User completed a wealth journey step */
  WEALTH_JOURNEY_STEP_COMPLETED = 'WEALTH_JOURNEY_STEP_COMPLETED',
  /** User hit a blocker in the wealth journey */
  WEALTH_JOURNEY_BLOCKED = 'WEALTH_JOURNEY_BLOCKED',
  /** Fund scheme details fetched */
  WEALTH_FUND_DETAILS_FETCHED = 'WEALTH_FUND_DETAILS_FETCHED',
  /** Transaction history fetched */
  WEALTH_TRANSACTIONS_FETCHED = 'WEALTH_TRANSACTIONS_FETCHED',

  // ---- Consent ----
  /** Credit bureau consent changed */
  CONSENT_CREDIT_BUREAU_CHANGED = 'CONSENT_CREDIT_BUREAU_CHANGED',
  /** Location access consent changed */
  CONSENT_LOCATION_ACCESS_CHANGED = 'CONSENT_LOCATION_ACCESS_CHANGED',
  /** Personal data usage consent changed */
  CONSENT_PERSONAL_DATA_USAGE_CHANGED = 'CONSENT_PERSONAL_DATA_USAGE_CHANGED',
  /** Email marketing consent changed */
  CONSENT_EMAIL_MARKETING_CHANGED = 'CONSENT_EMAIL_MARKETING_CHANGED',
  /** SMS marketing consent changed */
  CONSENT_SMS_MARKETING_CHANGED = 'CONSENT_SMS_MARKETING_CHANGED',
  /** WhatsApp marketing consent changed */
  CONSENT_WHATSAPP_MARKETING_CHANGED = 'CONSENT_WHATSAPP_MARKETING_CHANGED',
  /** In-app promotions consent changed */
  CONSENT_IN_APP_PROMOTIONS_CHANGED = 'CONSENT_IN_APP_PROMOTIONS_CHANGED',
  /** Usage analytics consent changed */
  CONSENT_USAGE_ANALYTICS_CHANGED = 'CONSENT_USAGE_ANALYTICS_CHANGED',
  /** Cookie tracking consent changed */
  CONSENT_COOKIE_TRACKING_CHANGED = 'CONSENT_COOKIE_TRACKING_CHANGED',
  /** Promotional communication consent changed */
  CONSENT_PROMOTIONAL_COMMUNICATION_CHANGED = 'CONSENT_PROMOTIONAL_COMMUNICATION_CHANGED',
  /** Terms and conditions consent changed */
  CONSENT_TERMS_AND_CONDITIONS_CHANGED = 'CONSENT_TERMS_AND_CONDITIONS_CHANGED',
  /** Privacy policy consent changed */
  CONSENT_PRIVACY_POLICY_CHANGED = 'CONSENT_PRIVACY_POLICY_CHANGED',
  /** Grievance sharing consent changed */
  CONSENT_GRIEVANCE_SHARING_CHANGED = 'CONSENT_GRIEVANCE_SHARING_CHANGED',
  /** Data sharing with lending partners consent changed */
  CONSENT_DATA_SHARING_WITH_LENDING_PARTNERS_CHANGED = 'CONSENT_DATA_SHARING_WITH_LENDING_PARTNERS_CHANGED',
  /** Mutual fund portfolio consent changed */
  CONSENT_MUTUAL_FUND_PORTFOLIO_CHANGED = 'CONSENT_MUTUAL_FUND_PORTFOLIO_CHANGED',
  /** Product terms consent changed */
  CONSENT_PRODUCT_TERMS_CHANGED = 'CONSENT_PRODUCT_TERMS_CHANGED',
  /** Partner data sharing consent changed */
  CONSENT_PARTNER_DATA_SHARING_CHANGED = 'CONSENT_PARTNER_DATA_SHARING_CHANGED',
}

/** The wire name for a backend domain event — always the enum *value*. */
export type DomainEventWireName = `${DomainEventName}`;
