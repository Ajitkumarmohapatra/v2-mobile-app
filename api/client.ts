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
  NetworkError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';
import { routeKeyFor, scheduleRequest } from '@/api/request-scheduler';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import { isKnownOffline } from '@/lib/device/network';
import { logDebug, logWarn, recordCrashError } from '@/lib/observability';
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
}

interface CustomInternalConfig extends InternalAxiosRequestConfig {
  requiresAuth?: boolean;
  encryptPayload?: boolean;
  unauthorizedHandling?: 'default' | 'passthrough';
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

  await maybeEncryptRequestBody(config);
  applyHeaders(config);

  if (config.requiresAuth !== false) {
    const token = useAuthStore.getState().token;
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  }

  config.metadata = { startTime: Date.now() };
  logDebug(`[api] → ${reqLabel(config)} (base=${config.baseURL ?? ''})`);

  return config;
});

/**
 * Which endpoint failed, with identifiers folded away.
 *
 * A failure count with no endpoint on it says something is broken and nothing
 * about what, which is the difference between a five-minute answer and a
 * code-reading exercise. `routeKeyFor` is what the rate limiter already groups
 * by, so the value matches the bucket the server rejected.
 */
function failureRoute(config?: { method?: string; url?: string }): string {
  return routeKeyFor(config?.method ?? 'GET', config?.url ?? '');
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
    logDebug(
      `[api] ← ${response.status} ${reqLabel(config)} (${elapsedMs(config)}ms)`,
    );
    return response;
  },
  (error: AxiosError<{ message?: string; error?: string }>) => {
    const status = error.response?.status;
    const config = error.config as CustomInternalConfig | undefined;
    const data = error.response?.data as Record<string, unknown> | undefined;

    if (status === 401) {
      if (config?.unauthorizedHandling !== 'passthrough') {
        useAuthStore.getState().logout();
        useAuthRequiredStore.getState().setShowAuthDrawer(true);
      }
      return Promise.reject(new AuthError());
    }

    if (status === 429) {
      const header = error.response?.headers?.['retry-after'];
      const parsed = header ? parseInt(String(header), 10) : Number.NaN;
      const fromServer = Number.isFinite(parsed);
      // A rate limit reported nothing at all until now, which made it the one
      // failure the app could not see: the transport swallows the ones it can
      // wait out, and the ones it cannot reach the user as somebody else's
      // error copy. Whether a screen died on a 429 or a 500 is not something to
      // find out by reading code.
      logEvent(ANALYTICS_EVENT_NAMES.EXTERNAL_API_CALL_FAILED, {
        method: (config?.method ?? 'GET').toUpperCase(),
        status: 429,
        has_response: true,
        route: failureRoute(config),
      });
      if (__DEV__) {
        logWarn(
          `[api] ✗ 429 ${reqLabel(config)} (${elapsedMs(config)}ms)`,
          fromServer ? `retry-after=${parsed}s` : 'no retry-after',
        );
      }
      // The fallback stays a minute: it is what the resend timers count down
      // when an OTP endpoint rate-limits without a header.
      return Promise.reject(
        new RateLimitError(fromServer ? parsed : 60, fromServer),
      );
    }

    const timeout =
      error.code === 'ECONNABORTED' || /timeout/i.test(error.message ?? '');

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
          route: failureRoute(config),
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
      route: failureRoute(config),
    });

    if (__DEV__) {
      logWarn(
        `[api] ✗ ${status ?? 'ERR'} ${reqLabel(config)} (${elapsedMs(config)}ms)`,
        error.code ?? '',
        message,
      );
    }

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

export function apiRequest<TResponse, TPayload = undefined>(
  endpoint: string,
  method: Method,
  payload?: TPayload,
  config?: CustomAxiosRequestConfig,
): Promise<TResponse> {
  if (!ALLOWED_METHODS.has(String(method).toUpperCase())) {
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
  return scheduleRequest(
    () =>
      apiClient
        .request<TResponse>({ ...config, url: endpoint, method, data: payload })
        .then((res) => res.data),
    routeKeyFor(String(method), endpoint),
  );
}
