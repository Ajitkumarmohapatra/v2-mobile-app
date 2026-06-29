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
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];
