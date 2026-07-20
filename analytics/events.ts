/**
 * Canonical event-name registry. Reference these constants instead of raw
 * strings so every provider receives identical names and typos are caught.
 */
export const ANALYTICS_EVENT_NAMES = {
  APP_OPEN: 'app_open',
  SCREEN_VIEW: 'screen_view',
  LOGIN: 'login',
  LOGOUT: 'logout',
  SIGNUP_STARTED: 'signup_started',
  SIGNUP_COMPLETED: 'signup_completed',
  SIGNUP_INTENT_OPTION_SELECTED: 'signup_intent_option_selected',
  SIGNUP_INTENT_CONTINUE: 'signup_intent_continue',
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
  SIGNUP_PAN_HELP_OPENED: 'signup_pan_help_opened',
  SIGNUP_PAN_RETRY: 'signup_pan_retry',
  SIGNUP_PAN_VERIFY: 'signup_pan_verify',
  SIGNUP_PAN_CHANGE_AFTER_CONFLICT: 'signup_pan_change_after_conflict',
  SIGNUP_PAN_RECHECK_NOT_FOUND: 'signup_pan_recheck_not_found',
  SIGNUP_PAN_SUPPORT_OPENED: 'signup_pan_support_opened',
  SIGNUP_PAN_UNDER_18_EXIT: 'signup_pan_under_18_exit',
  EXTERNAL_API_CALL_FAILED: 'external_api_call_failed',
  EXTERNAL_API_TIMEOUT: 'external_api_timeout',
  API_ERROR: 'api_error',
  NETWORK_OFFLINE_BLOCKED: 'network_offline_blocked',
  UI_CRASH: 'ui_crash',
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];
