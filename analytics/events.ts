import { DomainEventName } from '@/analytics/domain-events';

export const ANALYTICS_EVENT_NAMES = {
  APP_OPEN: 'app_open',
  SCREEN_VIEW: 'screen_view',
  /** A push notification was tapped, whatever channel rendered it. */
  NOTIFICATION_OPENED: 'notification_opened',
  /** A push token was obtained and handed to the channels that need it. */
  PUSH_TOKEN_REGISTERED: 'push_token_registered',
  LOGIN: 'login',
  LOGOUT: 'logout',
  SIGNUP_STARTED: 'signup_started',
  SIGNUP_COMPLETED: 'signup_completed',
  SIGNUP_DEVICE_PERMISSIONS_REQUESTED: 'signup_device_permissions_requested',
  SIGNUP_INTENT_OPTION_SELECTED: 'signup_intent_option_selected',
  SIGNUP_INTENT_CONTINUE: 'signup_intent_continue',
  SIGNUP_INTENT_HELP_OPENED: 'signup_intent_help_opened',
  SIGNUP_INVEST_AMOUNT_FREQUENCY_SELECTED:
    'signup_invest_amount_frequency_selected',
  SIGNUP_INVEST_AMOUNT_FUND_SELECTED: 'signup_invest_amount_fund_selected',
  SIGNUP_INVEST_AMOUNT_GOAL_SELECTED: 'signup_invest_amount_goal_selected',
  SIGNUP_INVEST_AMOUNT_FUND_DETAILS_OPENED:
    'signup_invest_amount_fund_details_opened',
  SIGNUP_INVEST_AMOUNT_HELP_OPENED: 'signup_invest_amount_help_opened',
  SIGNUP_INVEST_AMOUNT_RETRY: 'signup_invest_amount_retry',
  SIGNUP_INVEST_AMOUNT_CONTINUE: 'signup_invest_amount_continue',
  SIGNUP_BORROW_UNLOCK_RETRY: 'signup_borrow_unlock_retry',
  SIGNUP_PAN_AUTO_FETCH: 'signup_pan_auto_fetch',
  SIGNUP_PAN_HELP_OPENED: 'signup_pan_help_opened',
  SIGNUP_PAN_RETRY: 'signup_pan_retry',
  SIGNUP_PAN_VERIFY: 'signup_pan_verify',
  SIGNUP_PAN_VERIFY_FAILED: 'signup_pan_verify_failed',
  SIGNUP_PAN_CHANGE_AFTER_CONFLICT: 'signup_pan_change_after_conflict',
  SIGNUP_PAN_RECHECK_NOT_FOUND: 'signup_pan_recheck_not_found',
  SIGNUP_PAN_SUPPORT_OPENED: 'signup_pan_support_opened',
  SIGNUP_PAN_UNDER_18_EXIT: 'signup_pan_under_18_exit',
  SIGNUP_EMAIL_HELP_OPENED: 'signup_email_help_opened',
  SIGNUP_EMAIL_SEND_OTP: 'signup_email_send_otp',
  SIGNUP_EMAIL_RESEND_OTP: 'signup_email_resend_otp',
  SIGNUP_EMAIL_EDIT: 'signup_email_edit',
  SIGNUP_EMAIL_VERIFY_OTP: 'signup_email_verify_otp',
  SIGNUP_EMAIL_VERIFY_GOOGLE: 'signup_email_verify_google',
  SIGNUP_EMAIL_RETRY: 'signup_email_retry',
  WEALTH_ADDITIONAL_DETAILS_HELP_OPENED:
    'wealth_additional_details_help_opened',
  WEALTH_ADDITIONAL_DETAILS_SUBMIT: 'wealth_additional_details_submit',
  WEALTH_KYC_HELP_OPENED: 'wealth_kyc_help_opened',
  WEALTH_KYC_CONSENT_CHANGED: 'wealth_kyc_consent_changed',
  WEALTH_KYC_CONTINUE: 'wealth_kyc_continue',
  WEALTH_KYC_RETRY: 'wealth_kyc_retry',
  HOME_TAB_SELECTED: 'home_tab_selected',
  WEALTH_DASHBOARD_HELP_OPENED: 'wealth_dashboard_help_opened',
  WEALTH_DASHBOARD_RETRY: 'wealth_dashboard_retry',
  WEALTH_DASHBOARD_SIP_OPENED: 'wealth_dashboard_sip_opened',
  WEALTH_DASHBOARD_SIP_RESUMED: 'wealth_dashboard_sip_resumed',
  WEALTH_DASHBOARD_WITHDRAW_OPENED: 'wealth_dashboard_withdraw_opened',
  WEALTH_DASHBOARD_TRANSACTIONS_OPENED: 'wealth_dashboard_transactions_opened',
  WEALTH_DASHBOARD_INVEST_MORE: 'wealth_dashboard_invest_more',
  WEALTH_DASHBOARD_CREDIT_LINE_OPENED: 'wealth_dashboard_credit_line_opened',
  WEALTH_DASHBOARD_DAILY_SIP_OPENED: 'wealth_dashboard_daily_sip_opened',
  WEALTH_DASHBOARD_RECENT_ORDER_OPENED: 'wealth_dashboard_recent_order_opened',
  WEALTH_TRANSACTIONS_FILTER_OPENED: 'wealth_transactions_filter_opened',
  WEALTH_TRANSACTIONS_FILTER_APPLIED: 'wealth_transactions_filter_applied',
  WEALTH_TRANSACTIONS_RETRY: 'wealth_transactions_retry',
  WEALTH_TRANSACTIONS_REFRESH: 'wealth_transactions_refresh',
  WEALTH_TRANSACTION_DETAIL_OPENED: 'wealth_transaction_detail_opened',
  WEALTH_TRANSACTION_DETAIL_RETRY: 'wealth_transaction_detail_retry',
  WEALTH_TRANSACTION_DETAIL_COPIED: 'wealth_transaction_detail_copied',
  WEALTH_TRANSACTION_DETAIL_ORDER_OPENED:
    'wealth_transaction_detail_order_opened',
  WEALTH_SIP_DETAILS_RETRY: 'wealth_sip_details_retry',
  WEALTH_SIP_DETAILS_CONTINUE: 'wealth_sip_details_continue',
  WEALTH_SIP_DETAILS_INCREASE_AMOUNT: 'wealth_sip_details_increase_amount',
  WEALTH_SIP_DETAILS_CANCEL_OPENED: 'wealth_sip_details_cancel_opened',
  WEALTH_SIP_DETAILS_TRANSACTIONS_OPENED:
    'wealth_sip_details_transactions_opened',
  /** The consequences screen was acknowledged and the reason step opened. */
  WEALTH_SIP_CANCEL_REASON_OPENED: 'wealth_sip_cancel_reason_opened',
  WEALTH_SIP_CANCEL_SUBMITTED: 'wealth_sip_cancel_submitted',
  WEALTH_SIP_CANCEL_SUCCEEDED: 'wealth_sip_cancel_succeeded',
  WEALTH_SIP_CANCEL_FAILED: 'wealth_sip_cancel_failed',
  WEALTH_SIP_CANCEL_RETRY: 'wealth_sip_cancel_retry',
  WEALTH_WITHDRAW_RETRY: 'wealth_withdraw_retry',
  WEALTH_WITHDRAW_MODE_SELECTED: 'wealth_withdraw_mode_selected',
  WEALTH_WITHDRAW_CONTINUE: 'wealth_withdraw_continue',
  WEALTH_WITHDRAW_BORROW_CONTINUE: 'wealth_withdraw_borrow_continue',
  WEALTH_WITHDRAW_EMPTY_START_SIP: 'wealth_withdraw_empty_start_sip',
  WEALTH_WITHDRAW_EMPTY_CONTACT_SUPPORT:
    'wealth_withdraw_empty_contact_support',
  WEALTH_WITHDRAW_OTP_SUBMIT: 'wealth_withdraw_otp_submit',
  WEALTH_WITHDRAW_OTP_RESEND: 'wealth_withdraw_otp_resend',
  BORROW_HELP_OPENED: 'borrow_help_opened',
  ACTIVITY_HELP_OPENED: 'activity_help_opened',
  HISTORY_HELP_OPENED: 'history_help_opened',
  ACTIVITY_CADENCE_TAB_SELECTED: 'activity_cadence_tab_selected',
  ACTIVITY_STATUS_FILTER_OPENED: 'activity_status_filter_opened',
  ACTIVITY_STATUS_FILTER_APPLIED: 'activity_status_filter_applied',
  ACTIVITY_SIP_OPENED: 'activity_sip_opened',
  ACTIVITY_SIP_RESUMED: 'activity_sip_resumed',
  ACTIVITY_TRANSACTIONS_OPENED: 'activity_transactions_opened',
  ACTIVITY_START_SIP: 'activity_start_sip',
  ACTIVITY_RETRY: 'activity_retry',
  BORROW_RETRY: 'borrow_retry',
  BORROW_START_SIP: 'borrow_start_sip',
  REWARDS_OPENED: 'rewards_opened',
  REWARDS_HELP_OPENED: 'rewards_help_opened',
  REWARDS_INVITE_SHARED: 'rewards_invite_shared',
  REFERRAL_INSTALL_REFERRER_CHECKED: 'referral_install_referrer_checked',
  REFERRAL_INSTALL_REFERRER_FAILED: 'referral_install_referrer_failed',
  INSTALL_ATTRIBUTED: 'install_attributed',
  REFERRAL_LINK_CAPTURED: 'referral_link_captured',
  REFERRAL_AUTO_VALIDATED: 'referral_auto_validated',
  REFERRAL_AUTO_REJECTED: 'referral_auto_rejected',
  REFERRAL_AUTO_APPLIED: 'referral_auto_applied',
  REWARDS_LINK_COPIED: 'rewards_link_copied',
  REWARDS_CODE_COPIED: 'rewards_code_copied',
  PROFILE_OPENED: 'profile_opened',
  PROFILE_ACCOUNT_DETAILS_OPENED: 'profile_account_details_opened',
  PROFILE_NOTIFICATION_SETTING_OPENED: 'profile_notification_setting_opened',
  PROFILE_LOCATION_SETTING_OPENED: 'profile_location_setting_opened',
  PROFILE_THEME_OPENED: 'profile_theme_opened',
  PROFILE_THEME_CHANGED: 'profile_theme_changed',
  PROFILE_HELP_OPENED: 'profile_help_opened',
  PROFILE_ABOUT_OPENED: 'profile_about_opened',
  PROFILE_TERMS_OPENED: 'profile_terms_opened',
  PROFILE_LOGOUT_OPENED: 'profile_logout_opened',
  PROFILE_LOGOUT_CONFIRMED: 'profile_logout_confirmed',
  PROFILE_RETRY: 'profile_retry',
  HELP_CENTER_WHATSAPP_OPENED: 'help_center_whatsapp_opened',
  HELP_CENTER_EMAIL_OPENED: 'help_center_email_opened',
  EXTERNAL_API_CALL_FAILED: 'external_api_call_failed',
  EXTERNAL_API_TIMEOUT: 'external_api_timeout',
  EXTERNAL_APP_OPENED: 'external_app_opened',
  EXTERNAL_APP_OPEN_FAILED: 'external_app_open_failed',
  API_ERROR: 'api_error',
  NETWORK_OFFLINE_BLOCKED: 'network_offline_blocked',
  UI_CRASH: 'ui_crash',

  /**
   * Auth funnel. These are client-side events — the backend's equivalents
   * (`onboarding.mobile_verified`, `email_verification_initiated`) describe the
   * server-side verification, not the user's interaction with the OTP screen.
   *
   * The UPPERCASE values are the one deliberate exception to this registry's
   * lower_snake_case convention: they are already live in Firebase and PostHog,
   * and Google Ads / dashboard definitions are configured against these exact
   * strings. Renaming them detaches live reporting, so they are centralised
   * here verbatim rather than being renamed in the same change that fixed the
   * duplicates. Renaming them is a separate, deliberate decision.
   *
   * The bare `OTP_REQUESTED` / `OTP_VERIFIED` / `OTP_VERIFICATION_FAILED`
   * aliases that used to fire alongside each of these were removed: the SIP
   * consent flow emitted the same three names, so their totals were signup and
   * consent summed together and could not be read as either funnel.
   */
  AUTH_OTP_REQUESTED: 'AUTH_OTP_REQUESTED',
  AUTH_OTP_VERIFIED: 'AUTH_OTP_VERIFIED',
  AUTH_OTP_VERIFICATION_FAILED: 'AUTH_OTP_VERIFICATION_FAILED',
  AUTH_LOGIN_COMPLETED: 'AUTH_LOGIN_COMPLETED',
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

/**
 * Marketing conversion events — the frontend's Google Ads funnel.
 *
 * These go to **Firebase Analytics only**, which is what feeds Google Ads
 * through the Firebase ↔ Google Ads link. PostHog does not need a second copy,
 * and Meta receives nothing from this app at all (see
 * `analytics/tools/meta/meta.analytics.ts`).
 *
 * WHY THE FRONTEND SENDS THESE AT ALL, GIVEN THE BACKEND ALSO EMITS THEM
 *
 * The backend's GA4 copy is sent over the Measurement Protocol with
 * `client_id` set to a backend user id. That can never be joined to a campaign,
 * a session, or an install — so it is useless for ad attribution. Only the
 * Firebase SDK copy carries the app instance id Google Ads needs. The two
 * copies therefore serve different jobs and live on different destinations:
 * business reporting server-side, ad attribution client-side.
 *
 * Names come from `DomainEventName`, never from a literal. The enum VALUE is
 * what goes on the wire, and for 29 of the 146 backend events that value is not
 * the same string as the key — `LEAD_CREATED` is really `lead.created`. Google
 * Ads conversion actions are configured against these exact wire strings, so a
 * renamed one silently detaches a live conversion.
 */
export const CONVERSION_EVENT_NAMES = [
  // Lead & onboarding
  DomainEventName.LEAD_CREATED,
  DomainEventName.USER_CREATED,
  DomainEventName.ONBOARDING_MOBILE_VERIFIED,
  DomainEventName.ONBOARDING_EMAIL_VERIFIED,
  // User profile
  DomainEventName.USER_BASIC_DETAILS_SUBMITTED,
  DomainEventName.USER_PROFILE_UPDATED,
  DomainEventName.USER_ADDRESS_UPDATED,
  DomainEventName.USER_ADDITIONAL_DETAIL_UPDATED,
  DomainEventName.USER_PAN_VERIFICATION_INITIATED,
  // Was 'USER_PAN_VERIFICATION_COMPLETED', which is not a backend event at all.
  // The real one is USER_PAN_VERIFIED.
  DomainEventName.USER_PAN_VERIFIED,
  DomainEventName.USER_PAN_VERIFICATION_FAILED,
  DomainEventName.USER_BANK_ACCOUNT_CREATED,
  DomainEventName.BANK_ACCOUNT_VERIFIED,
  // Wealth journey
  DomainEventName.WEALTH_JOURNEY_STATUS_RESOLVED,
  DomainEventName.WEALTH_JOURNEY_BLOCKED,
  DomainEventName.WEALTH_PRE_VERIFICATION_TRIGGERED,
  DomainEventName.WEALTH_PRE_VERIFICATION_COMPLETED,
  DomainEventName.WEALTH_PRE_VERIFICATION_FAILED,
  DomainEventName.WEALTH_READINESS_VERIFIED,
  DomainEventName.WEALTH_PAN_VERIFICATION_COMPLETED,
  DomainEventName.WEALTH_NAME_VERIFICATION_COMPLETED,
  DomainEventName.WEALTH_DOB_VERIFICATION_COMPLETED,
  DomainEventName.WEALTH_BANK_VERIFICATION_COMPLETED,
  // Wealth KYC
  DomainEventName.WEALTH_KYC_INITIATED,
  DomainEventName.WEALTH_KYC_RESUMED,
  DomainEventName.WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED,
  DomainEventName.WEALTH_KYC_ESIGN_REDIRECT_GENERATED,
  DomainEventName.WEALTH_KYC_SIGNATURE_UPLOADED,
  DomainEventName.WEALTH_KYC_EVALUATION_COMPLETED,
  DomainEventName.WEALTH_KYC_SUBMITTED,
  DomainEventName.WEALTH_KYC_SUCCESSFUL,
  DomainEventName.WEALTH_KYC_REJECTED,
  // Wealth investment
  DomainEventName.WEALTH_INVESTMENT_AMOUNT_SELECTED,
  DomainEventName.WEALTH_INVESTMENT_ORDER_CREATED,
  DomainEventName.WEALTH_INVESTMENT_ORDER_UPDATED,
  DomainEventName.WEALTH_INVESTMENT_BANK_LINKED,
  DomainEventName.WEALTH_INVESTMENT_ORDER_PLACED,
  DomainEventName.WEALTH_INVESTMENT_ORDER_FAILED,
  // Mandate
  DomainEventName.WEALTH_MANDATE_CREATED,
  DomainEventName.WEALTH_MANDATE_URL_GENERATED,
  DomainEventName.WEALTH_MANDATE_SUBMITTED,
  DomainEventName.WEALTH_MANDATE_APPROVED,
  DomainEventName.WEALTH_MANDATE_CANCELLED,
  // Consent
  DomainEventName.WEALTH_SIP_CONSENT_OTP_TRIGGERED,
  DomainEventName.WEALTH_SIP_CONSENT_OTP_VERIFIED,
  DomainEventName.WEALTH_SIP_CONSENT_OTP_FAILED,
  DomainEventName.WEALTH_REDEMPTION_CONSENT_OTP_TRIGGERED,
  DomainEventName.WEALTH_REDEMPTION_ORDER_CREATED,
  DomainEventName.WEALTH_REDEMPTION_CONSENT_VERIFIED,
  DomainEventName.WEALTH_REDEMPTION_CONSENT_FAILED,
  // Purchase plan
  DomainEventName.WEALTH_PURCHASE_PLAN_CREATED,
  DomainEventName.WEALTH_PURCHASE_PLAN_CONFIRMED,
  DomainEventName.WEALTH_PURCHASE_PLAN_SUBMITTED,
  DomainEventName.WEALTH_PURCHASE_PLAN_ACTIVE,
  DomainEventName.WEALTH_PURCHASE_PLAN_FAILED,
  DomainEventName.WEALTH_PURCHASE_PLAN_CANCELLED,
] as const;

export type ConversionEventName = (typeof CONVERSION_EVENT_NAMES)[number];

/**
 * Conversions route to Firebase only. Keyed by wire name, which is what
 * `logEvent` receives.
 */
export const FIREBASE_ONLY_EVENT_NAMES: ReadonlySet<string> = new Set<string>(
  CONVERSION_EVENT_NAMES,
);
