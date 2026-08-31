/**
 * The FAQ context a screen belongs to.
 *
 * A screen names one of these on its `PageHeader` and nothing else — the copy,
 * the support tags and the analytics event all hang off the key in
 * `FAQ_CONTENT`. Never pass a bare string: an unknown key would leave the
 * header with no help at all, and the compiler is what stops that.
 */
export enum FAQPage {
  /* Signup ---------------------------------------------------------------- */
  SIGNUP_INTENT = 'signup_intent',
  SIGNUP_NAME = 'signup_name',
  SIGNUP_MOBILE = 'signup_mobile',
  SIGNUP_EMAIL = 'signup_email',
  SIGNUP_PAN = 'signup_pan',

  /* SIP setup ------------------------------------------------------------- */
  SIP_CREATE = 'sip_create',
  SIP_READINESS = 'sip_readiness',
  ADDRESS_DETAILS = 'address_details',
  PERSONAL_DETAILS = 'personal_details',
  COMPLIANCE_DETAILS = 'compliance_details',
  KYC_DIGILOCKER = 'kyc_digilocker',
  KYC_SIGNATURE = 'kyc_signature',
  BANK_ACCOUNT_SELECT = 'bank_account_select',
  BANK_ACCOUNT_ADD = 'bank_account_add',
  MANDATE = 'mandate',
  MANDATE_INIT = 'mandate_init',
  MANDATE_AUTHORIZE = 'mandate_authorize',
  MANDATE_SUCCESS = 'mandate_success',
  MANDATE_FAILED = 'mandate_failed',
  SIP_PAYMENT = 'sip_payment',
  SIP_PAYMENT_STUCK = 'sip_payment_stuck',
  SIP_CONSENT_OTP = 'sip_consent_otp',
  SIP_ORDER_SUCCESS = 'sip_order_success',
  SIP_ORDER_FAILED = 'sip_order_failed',

  /* Wealth ---------------------------------------------------------------- */
  SIP_LIST = 'sip_list',
  SIP_DETAILS = 'sip_details',
  /** The same details screen, read for a one-time order. */
  ORDER_DETAILS = 'order_details',
  SIP_CANCEL = 'sip_cancel',
  FUND_DETAILS = 'fund_details',
  TRANSACTION_DETAILS = 'transaction_details',

  /* Withdraw -------------------------------------------------------------- */
  WITHDRAW = 'withdraw',
  WITHDRAW_AMOUNT = 'withdraw_amount',
  WITHDRAW_CONFIRM = 'withdraw_confirm',
  WITHDRAW_OTP = 'withdraw_otp',
  WITHDRAW_STATUS = 'withdraw_status',

  /* Home ------------------------------------------------------------------ */
  HOME_INVEST = 'home_invest',
  HOME_BORROW = 'home_borrow',
  HOME_HISTORY = 'home_history',
  HOME_REFER = 'home_refer',

  /* Profile --------------------------------------------------------------- */
  PROFILE_ACCOUNT_DETAILS = 'profile_account_details',

  /* App ------------------------------------------------------------------- */
  APP_ERROR = 'app_error',
}

/** One question and its answer, as the drawer's accordion renders it. */
export interface FaqItem {
  question: string;
  answer: string;
}
