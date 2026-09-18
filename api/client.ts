import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { getApiClientHeaders } from '@/api/client-runtime-headers';
import {
  encryptJsonBody,
  isPayloadEncryptionConfigured,
} from '@/api/crypto/payload-envelope';
import {
  ApiError,
  AuthError,
  isRequestCanceled,
  NetworkError,
  parseRetryAfter,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';
import {
  requestGroupAvailability,
  routeKeyFor,
  scheduleRequest,
  type RateLimitReplayPolicy,
  type RequestGroupAvailability,
  type RequestRateLimitGroup,
  type ScheduledRequestClass,
} from '@/api/request-scheduler';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import { isKnownOffline } from '@/lib/device/network';
import {
  forLog,
  logInfo,
  logWarn,
  recordCrashError,
} from '@/lib/observability';
import { useAuthRequiredStore, useAuthStore } from '@/store/auth';
import {
  create,
  type AxiosError,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
  type Method,
} from 'axios';
import { Platform } from 'react-native';

export {
  ApiError,
  AuthError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';

/** Per-request options layered on top of axios config. */
export interface CustomAxiosRequestConfig extends AxiosRequestConfig {
  /** Attach the bearer token. Default true. */
  requiresAuth?: boolean;
  /** Encrypt the JSON body with the hybrid envelope. Default true. */
  encryptPayload?: boolean;
  /** How to handle a 401. `default` clears session + opens login. */
  unauthorizedHandling?: 'default' | 'passthrough';
  /** Explicitly enable bounded transport replay for an idempotent GET. */
  rateLimitReplay?: RateLimitReplayPolicy;
  /** Explicit non-PII handler template used by the admission scheduler. */
  schedulerRouteKey?: string;
}

interface CustomInternalConfig extends InternalAxiosRequestConfig {
  requiresAuth?: boolean;
  encryptPayload?: boolean;
  unauthorizedHandling?: 'default' | 'passthrough';
  rateLimitReplay?: RateLimitReplayPolicy;
  schedulerRouteKey?: string;
  /** Per-request timing seam for the API logger. */
  metadata?: { startTime: number };
}

function reqLabel(config?: {
  method?: string;
  url?: string;
  baseURL?: string;
}): string {
  const method = (config?.method ?? 'GET').toUpperCase();
  return `${method} ${config?.url ?? '?'}`;
}

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function maybeEncryptRequestBody(
  config: CustomInternalConfig,
): Promise<void> {
  if (config.encryptPayload === false) return;

  const method = (config.method ?? 'GET').toUpperCase();
  if (!METHODS_WITH_BODY.has(method)) return;

  const { data } = config;
  if (data == null || data === '' || typeof data === 'string') return;
  if (typeof FormData !== 'undefined' && data instanceof FormData) return;

  if (!isPayloadEncryptionConfigured()) {
    if (__DEV__) return; // allow plaintext in dev when no key is set
    throw new ApiError(
      'Payload encryption is required in release builds. Configure payloadEncKey, or pass encryptPayload: false for plaintext endpoints.',
    );
  }

  config.data = await encryptJsonBody(data);
}

function applyHeaders(config: CustomInternalConfig): void {
  for (const [key, value] of Object.entries(getApiClientHeaders())) {
    config.headers.set(key, value);
  }
}

// ── Instance ────────────────────────────────────────────────────────────────
// Bootstrap base URL is a build-time secret default; ConfigService may supply a
// live override (`api_url_override`) applied per request below — zero rebuild.
export const apiClient = create({
  baseURL: SecretsService.get('apiUrl'),
  adapter: Platform.OS === 'web' ? undefined : 'fetch',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor ───────────────────────────────────────────────────────
apiClient.interceptors.request.use(async (config: CustomInternalConfig) => {
  if (isKnownOffline()) {
    logEvent(ANALYTICS_EVENT_NAMES.NETWORK_OFFLINE_BLOCKED, {
      method: (config.method ?? 'GET').toUpperCase(),
    });
    throw new NetworkError();
  }

  // Live base-URL override from Remote Config (empty = keep build default).
  const override = ConfigService.getString(CONFIG_KEYS.apiUrlOverride, '');
  if (override) config.baseURL = override;

  // Captured before encryption: after `maybeEncryptRequestBody` the body is an
  // RSA/AES envelope, so logging it there would only ever print ciphertext.
  const plaintextBody = config.data;

  await maybeEncryptRequestBody(config);
  applyHeaders(config);

  if (config.requiresAuth !== false) {
    const token = useAuthStore.getState().token;
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  }

  config.metadata = { startTime: Date.now() };

  if (__DEV__) {
    logInfo(
      `[api] → ${reqLabel(config)} body=${forLog(plaintextBody)} (base=${config.baseURL ?? ''})`,
    );
  } else {
    logInfo(`[api] → ${reqLabel(config)}`);
  }

  return config;
});

/** Internal admission bucket. This value is never emitted to telemetry. */
function schedulerRoute(config?: {
  method?: string;
  url?: string;
  schedulerRouteKey?: string;
}): string {
  return (
    config?.schedulerRouteKey ??
    routeKeyFor(config?.method ?? 'GET', config?.url ?? '')
  );
}

/** Elapsed ms since the request interceptor stamped `startTime`, or `-1`. */
function elapsedMs(config?: CustomInternalConfig): number {
  const start = config?.metadata?.startTime;
  return typeof start === 'number' ? Date.now() - start : -1;
}

// ── Response interceptor ──────────────────────────────────────────────────────
function getErrorMessage(
  error: AxiosError<{ message?: string; errors?: Record<string, string> }>,
): string {
  const data = error.response?.data;
  if (data?.message) return data.message;
  if (data?.errors) {
    const first = Object.values(data.errors)[0];
    if (first) return first;
  }
  return error.message || 'An unexpected error occurred';
}

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    const config = response.config as CustomInternalConfig;
    logInfo(
      `[api] ← ${response.status} ${reqLabel(config)} (${elapsedMs(config)}ms)` +
        (__DEV__ ? ` body=${forLog(response.data)}` : ''),
    );
    return response;
  },
  (error: AxiosError<{ message?: string; error?: string }>) => {
    const status = error.response?.status;
    const config = error.config as CustomInternalConfig | undefined;
    const data = error.response?.data as Record<string, unknown> | undefined;

    // Axios cancellation is expected control flow. Preserve its identity so
    // TanStack can discard it without recording a false network failure.
    if (isRequestCanceled(error)) return Promise.reject(error);

    if (status === 401) {
      if (config?.unauthorizedHandling !== 'passthrough') {
        useAuthStore.getState().logout();
        useAuthRequiredStore.getState().setShowAuthDrawer(true);
      }
      return Promise.reject(new AuthError());
    }

    if (status === 429) {
      const header = error.response?.headers?.['retry-after'];
      const now = Date.now();
      const parsed = parseRetryAfter(header, now);
      const routeKey = schedulerRoute(config);
      // A rate limit reported nothing at all until now, which made it the one
      // failure the app could not see: the transport swallows the ones it can
      // wait out, and the ones it cannot reach the user as somebody else's
      // error copy. Whether a screen died on a 429 or a 500 is not something to
      // find out by reading code.
      logEvent(ANALYTICS_EVENT_NAMES.EXTERNAL_API_CALL_FAILED, {
        method: (config?.method ?? 'GET').toUpperCase(),
        status: 429,
        has_response: true,
      });
      if (__DEV__) {
        logWarn(
          `[api] ✗ 429 ${reqLabel(config)} (${elapsedMs(config)}ms)`,
          parsed ? `retry-at=${parsed.retryAt}` : 'no valid retry-after',
        );
      }
      // The fallback stays a minute: it is what the resend timers count down
      // when an OTP endpoint rate-limits without a header.
      return Promise.reject(
        new RateLimitError(parsed?.retryAfter ?? 60, parsed !== null, {
          retryAt: parsed?.retryAt ?? now + 60_000,
          routeKey,
          source: parsed?.source ?? 'fallback',
        }),
      );
    }

    // React Native's fetch does not carry axios's abort reason through: when
    // the client's own `timeout` fires, the request rejects as a bare
    // `DOMException('Aborted')` with no code, indistinguishable by shape from
    // a caller's cancel. The clock tells them apart — an abort that arrives
    // once the timeout has elapsed is the timeout.
    const elapsed = elapsedMs(config);
    const abortedAtDeadline =
      /aborted/i.test(error.message ?? '') &&
      elapsed >= 0 &&
      elapsed >= (config?.timeout ?? apiClient.defaults.timeout ?? 0);
    const timeout =
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      /timeout/i.test(error.message ?? '') ||
      abortedAtDeadline;

    if (!error.response) {
      const failure = timeout
        ? new TimeoutError()
        : new NetworkError(error.message || 'Network unavailable');

      logEvent(
        timeout
          ? ANALYTICS_EVENT_NAMES.EXTERNAL_API_TIMEOUT
          : ANALYTICS_EVENT_NAMES.EXTERNAL_API_CALL_FAILED,
        {
          method: error.config?.method?.toUpperCase(),
          status: 0,
          has_response: false,
        },
      );

      if (__DEV__) {
        logWarn(
          `[api] ✗ ${timeout ? 'TIMEOUT' : 'NETWORK'} ${reqLabel(config)} (${elapsedMs(config)}ms)`,
          error.code ?? '',
        );
      }

      return Promise.reject(failure);
    }

    const message = getErrorMessage(error);

    recordCrashError(error, {
      source: 'api_client',
      method: error.config?.method?.toUpperCase(),
      url: error.config?.url,
      status,
      code: error.code,
    });

    logEvent(ANALYTICS_EVENT_NAMES.EXTERNAL_API_CALL_FAILED, {
      method: error.config?.method?.toUpperCase(),
      status: status ?? 0,
      has_response: true,
    });

    // Every environment, with the response body: a failure you cannot see the
    // body of is the one that costs the most time to diagnose.
    logWarn(
      `[api] ✗ ${status ?? 'ERR'} ${reqLabel(config)} (${elapsedMs(config)}ms) ` +
        `code=${error.code ?? '-'} msg=${message} body=${forLog(data)}`,
    );

    const errorCode =
      data && typeof data.error === 'string' ? data.error : undefined;

    return Promise.reject(
      new ApiError(message, status, error.response?.data, errorCode),
    );
  },
);

// ── Typed request helper ──────────────────────────────────────────────────────
/**
 * The backend exposes GET and POST only — updates are POSTs, not PATCH/PUT.
 * Enforced here so a stray verb fails loudly in dev instead of 404ing in
 * production.
 */
const ALLOWED_METHODS = new Set(['GET', 'POST']);

export const USERS_CONTROLLER_RATE_LIMIT_GROUP = {
  key: 'users-controller',
  maxStarts: 5,
  windowMs: 60_000,
  maxBackgroundStarts: 4,
  maxQueued: 5,
} as const satisfies RequestRateLimitGroup;

/**
 * When the shared `/api/v1/users` budget would next let a request start.
 *
 * The budget is the app's own, not the server's, so a screen that makes the
 * user wait on it can say so — and count down against the pool's real deadline
 * — instead of showing a spinner that reads as a slow backend.
 */
export function usersControllerAdmission(
  requestClass: ScheduledRequestClass = 'mutation',
): RequestGroupAvailability {
  return requestGroupAvailability(
    USERS_CONTROLLER_RATE_LIMIT_GROUP,
    requestClass,
  );
}

export function usersControllerSchedulePolicy(
  endpoint: string,
  method: string,
  coreBaseUrl: string,
):
  | {
      rateLimitGroup: RequestRateLimitGroup;
      rateLimitReplay: 'never';
      requestClass: ScheduledRequestClass;
    }
  | undefined {
  let requestUrl: URL;
  try {
    const coreUrl = new URL(coreBaseUrl);
    requestUrl = new URL(endpoint, `${coreUrl.origin}/`);
    if (requestUrl.origin !== coreUrl.origin) return undefined;
  } catch {
    return undefined;
  }

  const { pathname } = requestUrl;
  if (pathname !== '/api/v1/users' && !pathname.startsWith('/api/v1/users/')) {
    return undefined;
  }

  return {
    rateLimitGroup: USERS_CONTROLLER_RATE_LIMIT_GROUP,
    rateLimitReplay: 'never',
    requestClass:
      method.toUpperCase() === 'GET' ? 'background-read' : 'mutation',
  };
}

export function apiRequest<TResponse, TPayload = undefined>(
  endpoint: string,
  method: Method,
  payload?: TPayload,
  config?: CustomAxiosRequestConfig,
): Promise<TResponse> {
  const normalizedMethod = String(method).toUpperCase();
  if (!ALLOWED_METHODS.has(normalizedMethod)) {
    return Promise.reject(
      new ApiError(
        `Unsupported HTTP method "${method}". This API is GET/POST only.`,
      ),
    );
  }
  if (!apiClient.defaults.baseURL) {
    return Promise.reject(new ApiError('Missing API URL in configuration.'));
  }
  // Every call in the app funnels through here, which makes this the one place
  // that can keep a launch burst from tripping the rate limiter — see
  // `scheduleRequest`.
  const usersControllerPolicy = usersControllerSchedulePolicy(
    endpoint,
    normalizedMethod,
    ConfigService.getString(CONFIG_KEYS.apiUrlOverride, '') ||
      apiClient.defaults.baseURL,
  );
  return scheduleRequest(
    () =>
      apiClient
        .request<TResponse>({ ...config, url: endpoint, method, data: payload })
        .then((res) => res.data),
    {
      method: normalizedMethod,
      routeKey:
        config?.schedulerRouteKey ?? routeKeyFor(normalizedMethod, endpoint),
      signal: config?.signal,
      rateLimitReplay:
        usersControllerPolicy?.rateLimitReplay ?? config?.rateLimitReplay,
      rateLimitGroup: usersControllerPolicy?.rateLimitGroup,
      requestClass: usersControllerPolicy?.requestClass,
    },
  );
}
