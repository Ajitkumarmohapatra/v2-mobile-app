import type { AnalyticsParams } from '@/analytics/types';

export const META_EVENT_NAME_ALIASES = {
  USER_IDENTIFIED: 'U_IDENTIFIED',
  USER_PAN_VERIFICATION_INITIATED: 'U_IDV_STARTED',
  USER_PAN_VERIFIED: 'U_IDV_CONFIRMED',
  USER_PAN_VERIFICATION_FAILED: 'U_IDV_FAILED',
  USER_BANK_ACCOUNT_CREATED: 'U_ACCT_CREATED',
  USER_BANK_ACCOUNT_SELECTED: 'U_ACCT_SELECTED',
  USER_BANK_ACCOUNT_UPDATED: 'U_ACCT_UPDATED',
  USER_NOMINEE_CREATED: 'U_PERSON_CREATED',
  WEALTH_PRE_VERIFICATION_TRIGGERED: 'W_PRE_CHECK_STARTED',
  WEALTH_PRE_VERIFICATION_COMPLETED: 'W_PRE_CHECK_DONE',
  WEALTH_PRE_VERIFICATION_FAILED: 'W_PRE_CHECK_FAILED',
  WEALTH_READINESS_VERIFIED: 'W_READY_CONFIRMED',
  WEALTH_KYC_INITIATED: 'W_IDV_STARTED',
  WEALTH_KYC_RESUMED: 'W_IDV_RESUMED',
  WEALTH_KYC_SIGNATURE_UPLOADED: 'W_IDV_SIG_UPLOADED',
  WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED: 'W_IDV_DOC_REDIRECT_READY',
  WEALTH_KYC_ESIGN_REDIRECT_GENERATED: 'W_IDV_SIGN_REDIRECT_READY',
  WEALTH_KYC_SUBMITTED: 'W_IDV_SUBMITTED',
  WEALTH_KYC_SUCCESSFUL: 'W_IDV_SUCCESS',
  WEALTH_KYC_REJECTED: 'W_IDV_REJECTED',
  WEALTH_KYC_EXPIRED: 'W_IDV_EXPIRED',
  WEALTH_KYC_EVALUATION_COMPLETED: 'W_IDV_CHECK_DONE',
  WEALTH_INVESTMENT_AMOUNT_SELECTED: 'W_S_SETUP_SELECTED',
  WEALTH_INVESTMENT_BANK_LINKED: 'W_S_ACCT_LINKED',
  WEALTH_INVESTMENT_ORDER_CREATED: 'W_S_FLOW_CREATED',
  WEALTH_INVESTMENT_ORDER_UPDATED: 'W_S_FLOW_UPDATED',
  WEALTH_INVESTMENT_ORDER_PLACED: 'W_S_FLOW_PLACED',
  WEALTH_INVESTMENT_ORDER_ACTIVE: 'W_S_FLOW_ACTIVE',
  WEALTH_INVESTMENT_ORDER_FAILED: 'W_S_FLOW_FAILED',
  WEALTH_INVESTMENT_ORDER_PAUSED: 'W_S_FLOW_PAUSED',
  WEALTH_MANDATE_URL_GENERATED: 'W_S_M_URL_READY',
  WEALTH_MANDATE_SUBMITTED: 'W_S_M_SUBMITTED',
  WEALTH_MANDATE_APPROVED: 'W_S_M_COMPLETED',
  WEALTH_MANDATE_REJECTED: 'W_S_M_REJECTED',
  WEALTH_MANDATE_CANCELLED: 'W_S_M_CANCELLED',
  WEALTH_MANDATE_STATUS_SYNCED: 'W_S_M_STATUS_SYNCED',
  WEALTH_SIP_CONSENT_OTP_TRIGGERED: 'W_S_C_OTP_TRIGGERED',
  WEALTH_SIP_CONSENT_OTP_VERIFIED: 'W_S_C_OTP_CONFIRMED',
  WEALTH_SIP_CONSENT_OTP_FAILED: 'W_S_C_OTP_FAILED',
  WEALTH_PAYMENT_URL_GENERATED: 'W_P_URL_READY',
  WEALTH_PAYMENT_INITIATED: 'W_P_STARTED',
  WEALTH_PAYMENT_SUCCESS: 'W_P_SUCCESS',
  WEALTH_PAYMENT_FAILED: 'W_P_FAILED',
  WEALTH_PAYMENT_STATUS_CHECKED: 'W_P_STATUS_CHECKED',
  WEALTH_REDEMPTION_INFO_FETCHED: 'W_R_INFO_FETCHED',
  WEALTH_REDEMPTION_CONSENT_OTP_TRIGGERED: 'W_R_C_OTP_TRIGGERED',
  WEALTH_REDEMPTION_CONSENT_VERIFIED: 'W_R_C_CONFIRMED',
  WEALTH_REDEMPTION_CONSENT_FAILED: 'W_R_C_FAILED',
  WEALTH_REDEMPTION_ORDER_CREATED: 'W_R_FLOW_CREATED',
  WEALTH_SIP_PAUSE_OTP_TRIGGERED: 'W_S_PAUSE_OTP_TRIGGERED',
  WEALTH_SIP_PAUSE_CONFIRMED: 'W_S_PAUSE_CONFIRMED',
  WEALTH_SIP_PAUSE_FAILED: 'W_S_PAUSE_FAILED',
  WEALTH_SIP_RESUME_SCHEDULED: 'W_S_RESUME_SCHEDULED',
  WEALTH_SIP_RESUME_EXECUTED: 'W_S_RESUME_DONE',
  WEALTH_SIP_RESUME_FAILED: 'W_S_RESUME_FAILED',
  WEALTH_JOURNEY_STATUS_RESOLVED: 'W_J_STATUS_RESOLVED',
  WEALTH_JOURNEY_STEP_COMPLETED: 'W_J_STEP_DONE',
  WEALTH_JOURNEY_BLOCKED: 'W_J_BLOCKED',
  WEALTH_FUND_DETAILS_FETCHED: 'W_F_DETAILS_FETCHED',
  WEALTH_TRANSACTIONS_FETCHED: 'W_TXNS_FETCHED',
  CONSENT_GRANTED: 'C_CONFIRMED',
  CONSENT_REVOKED: 'C_REMOVED',
  CONSENT_CREDIT_BUREAU_GRANTED: 'C_CRB_CONFIRMED',
  CONSENT_PORTFOLIO_ACCESS_GRANTED: 'C_PF_ACCESS_CONFIRMED',
} as const;

const META_PARAM_KEY_ALIASES: Record<string, string> = {
  accountId: 'acct_id',
  amount: 'selected_value',
  bankAccountId: 'acct_id',
  bankId: 'acct_id',
  bank_account_id: 'acct_id',
  bank_id: 'acct_id',
  frequency: 'cadence',
  fundId: 'item_id',
  fund_id: 'item_id',
  hasBank: 'has_acct',
  has_bank: 'has_acct',
  investmentOrderId: 'flow_id',
  investment_order_id: 'flow_id',
  mandateId: 'm_id',
  mandate_id: 'm_id',
  panNumber: 'idv_value',
  paymentStatus: 'p_status',
  requestId: 'request_id',
  sipId: 'flow_id',
  sip_id: 'flow_id',
};

const META_PARAM_VALUE_ALIASES: Record<string, string> = {
  CREDIT_BUREAU: 'CRB',
  DATA_SHARING_WITH_LENDING_PARTNERS: 'DATA_SHARE_PARTNERS',
  MUTUAL_FUND_PORTFOLIO: 'MUTUAL_F_PF',
};

const SENSITIVE_VALUE_REPLACEMENTS: [RegExp, string][] = [
  [/(^|[^A-Za-z0-9])approved(?=$|[^A-Za-z0-9])/gi, '$1complete'],
  [/(^|[^A-Za-z0-9])bank[-_\s]+account(?=$|[^A-Za-z0-9])/gi, '$1acct'],
  [/(^|[^A-Za-z0-9])credit[-_\s]+bureau(?=$|[^A-Za-z0-9])/gi, '$1crb'],
  [/(^|[^A-Za-z0-9])eligible(?=$|[^A-Za-z0-9])/gi, '$1step_ready'],
  [/(^|[^A-Za-z0-9])loan(?=$|[^A-Za-z0-9])/gi, '$1lead'],
  [/(^|[^A-Za-z0-9])mutual[-_\s]+fund(?=$|[^A-Za-z0-9])/gi, '$1mutual_f'],
  [/(^|[^A-Za-z0-9])investment[-_\s]+order(?=$|[^A-Za-z0-9])/gi, '$1flow'],
  [/(^|[^A-Za-z0-9])pre[-_\s]+verification(?=$|[^A-Za-z0-9])/gi, '$1pre_check'],
  [/(^|[^A-Za-z0-9])qualified(?=$|[^A-Za-z0-9])/gi, '$1step_ready'],
  [/(^|[^A-Za-z0-9])sanctioned(?=$|[^A-Za-z0-9])/gi, '$1complete'],
  [/(^|[^A-Za-z0-9])verified(?=$|[^A-Za-z0-9])/gi, '$1confirmed'],
  [
    /(^|[^A-Za-z0-9])data[-_\s]+sharing[-_\s]+with[-_\s]+lending[-_\s]+partners(?=$|[^A-Za-z0-9])/gi,
    '$1data_share_partners',
  ],
  [
    /(^|[^A-Za-z0-9])partner[-_\s]+data[-_\s]+sharing(?=$|[^A-Za-z0-9])/gi,
    '$1partner_data_share',
  ],
  [/(^|[^A-Za-z0-9])bank(?=$|[^A-Za-z0-9])/gi, '$1acct'],
  [/(^|[^A-Za-z0-9])bureau(?=$|[^A-Za-z0-9])/gi, '$1br'],
  [/(^|[^A-Za-z0-9])credit(?=$|[^A-Za-z0-9])/gi, '$1cr'],
  [/(^|[^A-Za-z0-9])fund(?=$|[^A-Za-z0-9])/gi, '$1f'],
  [/(^|[^A-Za-z0-9])investment(?=$|[^A-Za-z0-9])/gi, '$1flow'],
  [/(^|[^A-Za-z0-9])kyc(?=$|[^A-Za-z0-9])/gi, '$1idv'],
  [/(^|[^A-Za-z0-9])mandate(?=$|[^A-Za-z0-9])/gi, '$1m'],
  [/(^|[^A-Za-z0-9])pan(?=$|[^A-Za-z0-9])/gi, '$1idv'],
  [/(^|[^A-Za-z0-9])payment(?=$|[^A-Za-z0-9])/gi, '$1p'],
  [/(^|[^A-Za-z0-9])portfolio(?=$|[^A-Za-z0-9])/gi, '$1pf'],
  [/(^|[^A-Za-z0-9])redemption(?=$|[^A-Za-z0-9])/gi, '$1r'],
  [/(^|[^A-Za-z0-9])sip(?=$|[^A-Za-z0-9])/gi, '$1s'],
  [/(^|[^A-Za-z0-9])wealth(?=$|[^A-Za-z0-9])/gi, '$1w'],
];

const SENSITIVE_IDENTIFIER_REPLACEMENTS: [RegExp, string][] = [
  [/approved/gi, 'complete'],
  [/bank/gi, 'acct'],
  [/bureau/gi, 'br'],
  [/credit/gi, 'cr'],
  [/eligible/gi, 'step_ready'],
  [/fund/gi, 'f'],
  [/investment/gi, 'flow'],
  [/kyc/gi, 'idv'],
  [/loan/gi, 'lead'],
  [/mandate/gi, 'm'],
  [/pan/gi, 'idv'],
  [/payment/gi, 'p'],
  [/portfolio/gi, 'pf'],
  [/qualified/gi, 'step_ready'],
  [/redemption/gi, 'r'],
  [/sanctioned/gi, 'complete'],
  [/sip/gi, 's'],
  [/verified/gi, 'confirmed'],
  [/wealth/gi, 'w'],
];

function sanitizeMetaText(value: string): string {
  return SENSITIVE_VALUE_REPLACEMENTS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    value,
  );
}

function sanitizeMetaIdentifier(value: string): string {
  return SENSITIVE_IDENTIFIER_REPLACEMENTS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    value,
  );
}

function sanitizeMetaParamKey(key: string): string {
  return (
    META_PARAM_KEY_ALIASES[key] ?? sanitizeMetaIdentifier(key).slice(0, 40)
  );
}

function sanitizeMetaParamValue(
  value: string | number | boolean,
): string | number | boolean {
  if (typeof value !== 'string') return value;
  return META_PARAM_VALUE_ALIASES[value] ?? sanitizeMetaText(value);
}

function toMetaEventName(name: string): string {
  return (
    META_EVENT_NAME_ALIASES[name as keyof typeof META_EVENT_NAME_ALIASES] ??
    sanitizeMetaText(name)
  ).slice(0, 40);
}

export function toMetaAnalyticsPayload(
  name: string,
  params: AnalyticsParams,
): {
  name: string;
  params: Record<string, string | number | boolean>;
} {
  const metaParams: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    metaParams[sanitizeMetaParamKey(key)] = sanitizeMetaParamValue(value);
  }

  return {
    name: toMetaEventName(name),
    params: metaParams,
  };
}
