import {
  AdmissionQueueFullError,
  InvalidRequestRateLimitGroupError,
  RateLimitError,
  type RateLimitSource,
} from '@/api/errors';
import { logDebug } from '@/lib/observability/logging';

const DEFAULT_MAX_CONCURRENT_REQUESTS = 4;
const DEFAULT_INTERACTIVE_RESERVE = 1;
const DEFAULT_MAX_PER_ROUTE = 1;
const DEFAULT_MAX_RATE_LIMIT_RETRIES = 2;
/** Longest server-stated cooldown a safe GET may replay automatically. */
const DEFAULT_MAX_BACKOFF_MS = 4_000;
/** First route cooldown when a 429 has no usable Retry-After header. */
const DEFAULT_BASE_BACKOFF_MS = 600;
const DEFAULT_JITTER_MS = 250;
/** JavaScript timers overflow above a signed 32-bit millisecond delay. */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export type RateLimitReplayPolicy = 'safe' | 'never';
export type ScheduledRequestClass = 'background-read' | 'mutation';
export type ScheduledRequestPriority = 'background' | 'interactive';

export interface RequestRateLimitGroup {
  key: string;
  maxStarts: number;
  windowMs: number;
  maxBackgroundStarts?: number;
  maxQueued?: number;
}

export interface RequestSchedulerRuntime {
  now: () => number;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
  clearTimeout: (timerId: unknown) => void;
  random: () => number;
}

/** Structural subset shared by DOM AbortSignal and Axios's native signal. */
export interface RequestAbortSignal {
  readonly aborted: boolean;
  addEventListener?: AbortSignal['addEventListener'];
  removeEventListener?: AbortSignal['removeEventListener'];
}

export interface ScheduleRequestOptions {
  method?: string;
  routeKey?: string;
  signal?: RequestAbortSignal;
  /** Replay an idempotent GET only when the caller explicitly opts in. */
  rateLimitReplay?: RateLimitReplayPolicy;
  rateLimitGroup?: RequestRateLimitGroup;
  requestClass?: ScheduledRequestClass;
  priority?: ScheduledRequestPriority;
}

export type RequestSchedulerState = 'normal' | 'open' | 'half-open';

export interface RequestSchedulerTransition {
  scope: 'global' | 'route' | 'group';
  state: RequestSchedulerState;
  retryAt?: number;
  reason: 'rate-limit' | 'probe' | 'settled';
}

/** What the admission pool would do with a request in this group right now. */
export interface RequestGroupAvailability {
  /** True when a request would be dispatched without waiting. */
  admitsNow: boolean;
  /**
   * Epoch ms at which the group's next start becomes eligible, when a clock
   * decides it. `null` when nothing is holding the group back, or when the
   * block is a probe or a busy pool whose *outcome*, not the clock, releases it
   * — a countdown must never be invented for those.
   */
  nextEligibleAt: number | null;
}

export interface RequestSchedulerConfig {
  maxConcurrent?: number;
  interactiveReserve?: number;
  maxPerRoute?: number;
  maxRateLimitRetries?: number;
  maxBackoffMs?: number;
  baseBackoffMs?: number;
  jitterMs?: number;
  /** PII-safe state transitions containing no route detail. */
  onTransition?: (transition: RequestSchedulerTransition) => void;
  /** Injectable time primitives for deterministic admission tests. */
  runtime?: Partial<RequestSchedulerRuntime>;
}

export interface RequestScheduler {
  schedule<T>(
    send: () => Promise<T>,
    options?: ScheduleRequestOptions | string,
  ): Promise<T>;
  /**
   * Whether this group would admit a request now, and when it would if not.
   *
   * A read, not a reservation: nothing is recorded and the answer can be stale
   * by the time a request is scheduled. It exists so a screen can *say* it is
   * waiting on the local budget rather than showing a spinner that looks like
   * a slow server.
   */
  groupAvailability(
    group: RequestRateLimitGroup,
    requestClass?: ScheduledRequestClass,
  ): RequestGroupAvailability;
}

interface Circuit {
  state: Exclude<RequestSchedulerState, 'normal'>;
  retryAt: number;
  source: RateLimitSource;
}

interface PendingRequest {
  send: () => Promise<unknown>;
  method: string;
  routeKey?: string;
  signal?: RequestAbortSignal;
  rateLimitReplay: RateLimitReplayPolicy;
  rateLimitGroup?: RequestRateLimitGroup;
  requestClass: ScheduledRequestClass;
  priority: ScheduledRequestPriority;
  attempt: number;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  abortListener?: () => void;
}

interface Admission {
  globalProbe: boolean;
  routeProbe: boolean;
  groupProbe: Circuit | null;
}

interface GroupStartRecord {
  startedAt: number;
  requestClass: ScheduledRequestClass;
}

function positiveInteger(value: number | undefined, fallback: number): number {
  return Number.isInteger(value) && (value ?? 0) > 0 ? value! : fallback;
}

function nonNegativeNumber(
  value: number | undefined,
  fallback: number,
): number {
  return Number.isFinite(value) && (value ?? -1) >= 0 ? value! : fallback;
}

function validRateLimitGroup(group: RequestRateLimitGroup): boolean {
  return (
    Number.isInteger(group.maxStarts) &&
    group.maxStarts > 0 &&
    Number.isInteger(group.windowMs) &&
    group.windowMs > 0 &&
    (group.maxBackgroundStarts === undefined ||
      (Number.isInteger(group.maxBackgroundStarts) &&
        group.maxBackgroundStarts > 0)) &&
    (group.maxQueued === undefined ||
      (Number.isInteger(group.maxQueued) && group.maxQueued > 0))
  );
}

/** Epoch ms the group's rolling window frees a slot, or `null` if it has one. */
function groupWindowHold(
  starts: readonly GroupStartRecord[],
  group: RequestRateLimitGroup,
): number | null {
  return starts.length >= group.maxStarts
    ? starts[0].startedAt + group.windowMs
    : null;
}

/** The same, for the narrower budget background reads share within a group. */
function backgroundWindowHold(
  starts: readonly GroupStartRecord[],
  group: RequestRateLimitGroup,
  requestClass: ScheduledRequestClass,
): number | null {
  if (requestClass !== 'background-read') return null;
  if (group.maxBackgroundStarts === undefined) return null;

  const background = starts.filter(
    (record) => record.requestClass === 'background-read',
  );
  return background.length >= group.maxBackgroundStarts
    ? background[0].startedAt + group.windowMs
    : null;
}

function abortError(): Error {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

function isDynamicSegment(segment: string): boolean {
  if (!segment || /^v\d+$/i.test(segment)) return false;
  if (segment === ':id' || /^\d+$/.test(segment)) return true;
  if (/^[^/\s@]+@[^/\s@]+\.[^/\s@]+$/.test(segment)) return true;
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      segment,
    )
  ) {
    return true;
  }
  if (/^[0-9a-f]{16,}$/i.test(segment)) return true;

  // Backend identifiers such as USER10000001 and order ULIDs are long,
  // single path segments containing digits. Short structural names (`v1`,
  // `oauth2`) remain isolated handlers rather than being folded together.
  return (
    segment.length >= 8 && /\d/.test(segment) && /^[a-z0-9_-]+$/i.test(segment)
  );
}

/**
 * The server-side handler bucket for a request, with resource identifiers
 * folded away. Query strings and trailing slashes cannot split one handler.
 */
export function routeKeyFor(method: string, endpoint: string): string {
  let path: string;
  try {
    path = new URL(endpoint, 'https://request-scheduler.invalid').pathname;
  } catch {
    path = endpoint.split(/[?#]/, 1)[0] ?? '';
  }

  const segments = path
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        // Keep malformed encoded input stable rather than throwing in logging.
      }
      return isDynamicSegment(decoded) ? ':id' : decoded;
    });
  const normalized = segments.length > 0 ? `/${segments.join('/')}` : '/';

  return `${method.toUpperCase()} ${normalized}`;
}

function defaultPriorityFor(
  requestClass: ScheduledRequestClass,
): ScheduledRequestPriority {
  return requestClass === 'mutation' ? 'interactive' : 'background';
}

function normalizeOptions(
  options: ScheduleRequestOptions | string | undefined,
): Required<Pick<ScheduleRequestOptions, 'method' | 'rateLimitReplay'>> &
  Pick<ScheduleRequestOptions, 'routeKey' | 'signal' | 'rateLimitGroup'> & {
    requestClass: ScheduledRequestClass;
    priority: ScheduledRequestPriority;
  } {
  if (typeof options === 'string') {
    return {
      method: options.split(' ', 1)[0]?.toUpperCase() || 'GET',
      routeKey: options,
      rateLimitReplay: 'never',
      requestClass: 'background-read',
      priority: 'background',
    };
  }

  const method = (options?.method ?? 'GET').toUpperCase();
  const requestClass =
    options?.requestClass ??
    (method === 'GET' ? 'background-read' : 'mutation');
  return {
    method,
    routeKey: options?.routeKey,
    signal: options?.signal,
    rateLimitReplay: options?.rateLimitReplay ?? 'never',
    rateLimitGroup: options?.rateLimitGroup,
    requestClass,
    priority: options?.priority ?? defaultPriorityFor(requestClass),
  };
}

/**
 * Create an isolated admission pool. Core API and CDN traffic use separate
 * instances so one origin cannot consume the other's sockets or cooldowns.
 */
export function createRequestScheduler(
  config: RequestSchedulerConfig = {},
): RequestScheduler {
  const runtime: RequestSchedulerRuntime = {
    now: config.runtime?.now ?? Date.now,
    setTimeout:
      config.runtime?.setTimeout ??
      ((callback, delayMs) => setTimeout(callback, delayMs)),
    clearTimeout:
      config.runtime?.clearTimeout ??
      ((timerId) => clearTimeout(timerId as ReturnType<typeof setTimeout>)),
    random: config.runtime?.random ?? Math.random,
  };
  const maxConcurrent = positiveInteger(
    config.maxConcurrent,
    DEFAULT_MAX_CONCURRENT_REQUESTS,
  );
  const maxPerRoute = positiveInteger(
    config.maxPerRoute,
    DEFAULT_MAX_PER_ROUTE,
  );
  const maxBackgroundConcurrent = Math.max(
    1,
    maxConcurrent -
      nonNegativeNumber(config.interactiveReserve, DEFAULT_INTERACTIVE_RESERVE),
  );
  const maxRateLimitRetries = nonNegativeNumber(
    config.maxRateLimitRetries,
    DEFAULT_MAX_RATE_LIMIT_RETRIES,
  );
  const maxBackoffMs = nonNegativeNumber(
    config.maxBackoffMs,
    DEFAULT_MAX_BACKOFF_MS,
  );
  const baseBackoffMs = nonNegativeNumber(
    config.baseBackoffMs,
    DEFAULT_BASE_BACKOFF_MS,
  );
  const jitterMs = nonNegativeNumber(config.jitterMs, DEFAULT_JITTER_MS);

  let inFlight = 0;
  const routeInFlight = new Map<string, number>();
  const queued: PendingRequest[] = [];
  const groupStarts = new Map<string, GroupStartRecord[]>();
  const groupCircuits = new Map<string, Circuit>();
  const routeCircuits = new Map<string, Circuit>();
  let globalCircuit: Circuit | undefined;
  let wakeTimer: unknown;
  let wakeAt = Number.POSITIVE_INFINITY;

  function emit(transition: RequestSchedulerTransition): void {
    try {
      config.onTransition?.(transition);
    } catch {
      // Observability must never affect admission or request results.
    }
  }

  function randomJitter(): number {
    return jitterMs > 0 ? Math.floor(runtime.random() * jitterMs) : 0;
  }

  function clearWakeTimer(): void {
    if (wakeTimer !== undefined) runtime.clearTimeout(wakeTimer);
    wakeTimer = undefined;
    wakeAt = Number.POSITIVE_INFINITY;
  }

  function scheduleWake(retryAt: number): void {
    if (retryAt >= wakeAt) return;
    clearWakeTimer();
    wakeAt = retryAt;
    wakeTimer = runtime.setTimeout(
      () => {
        wakeTimer = undefined;
        wakeAt = Number.POSITIVE_INFINITY;
        pump();
      },
      Math.min(Math.max(0, retryAt - runtime.now()), MAX_TIMER_DELAY_MS),
    );
  }

  function activeGroupStarts(
    group: RequestRateLimitGroup,
    now: number,
  ): GroupStartRecord[] {
    const starts = groupStarts.get(group.key);
    if (!starts) return [];

    const firstActive = starts.findIndex(
      ({ startedAt }) => now - startedAt < group.windowMs,
    );
    if (firstActive < 0) {
      groupStarts.delete(group.key);
      return [];
    }
    if (firstActive > 0) starts.splice(0, firstActive);
    return starts;
  }

  function groupHasCapacity(request: PendingRequest, now: number): boolean {
    const group = request.rateLimitGroup;
    if (!group) return true;

    const starts = activeGroupStarts(group, now);
    const windowHold = groupWindowHold(starts, group);
    if (windowHold !== null) {
      scheduleWake(windowHold);
      return false;
    }

    const backgroundHold = backgroundWindowHold(
      starts,
      group,
      request.requestClass,
    );
    if (backgroundHold !== null) {
      scheduleWake(backgroundHold);
      return false;
    }

    return true;
  }

  function recordGroupStart(request: PendingRequest): void {
    const group = request.rateLimitGroup;
    if (!group) return;

    const starts = activeGroupStarts(group, runtime.now());
    const record = {
      startedAt: runtime.now(),
      requestClass: request.requestClass,
    };
    if (starts.length > 0) starts.push(record);
    else groupStarts.set(group.key, [record]);
  }

  function openGlobal(retryAt: number, source: RateLimitSource): void {
    const current = globalCircuit;
    const preservedDeadline = Math.max(globalCircuit?.retryAt ?? 0, retryAt);
    globalCircuit = {
      state: 'open',
      retryAt: preservedDeadline,
      source: current && current.retryAt > retryAt ? current.source : source,
    };
    emit({
      scope: 'global',
      state: 'open',
      retryAt: preservedDeadline,
      reason: 'rate-limit',
    });
  }

  function openRoute(
    routeKey: string,
    retryAt: number,
    source: RateLimitSource,
  ): void {
    const current = routeCircuits.get(routeKey);
    const preservedDeadline = Math.max(current?.retryAt ?? 0, retryAt);
    routeCircuits.set(routeKey, {
      state: 'open',
      retryAt: preservedDeadline,
      source: current && current.retryAt > retryAt ? current.source : source,
    });
    emit({
      scope: 'route',
      state: 'open',
      retryAt: preservedDeadline,
      reason: 'rate-limit',
    });
  }

  function openGroup(
    groupKey: string,
    retryAt: number,
    source: RateLimitSource,
  ): void {
    const current = groupCircuits.get(groupKey);
    const preservedDeadline = Math.max(current?.retryAt ?? 0, retryAt);
    groupCircuits.set(groupKey, {
      state: 'open',
      retryAt: preservedDeadline,
      source: current && current.retryAt > retryAt ? current.source : source,
    });
    emit({
      scope: 'group',
      state: 'open',
      retryAt: preservedDeadline,
      reason: 'rate-limit',
    });
  }

  function closeGlobal(): void {
    if (!globalCircuit) return;
    globalCircuit = undefined;
    emit({ scope: 'global', state: 'normal', reason: 'settled' });
  }

  function closeRoute(routeKey: string): void {
    if (!routeCircuits.has(routeKey)) return;
    routeCircuits.delete(routeKey);
    emit({
      scope: 'route',
      state: 'normal',
      reason: 'settled',
    });
  }

  function closeGroup(groupKey: string, probe: Circuit): void {
    const current = groupCircuits.get(groupKey);
    if (current !== probe || probe.state !== 'half-open') return;
    groupCircuits.delete(groupKey);
    emit({
      scope: 'group',
      state: 'normal',
      reason: 'settled',
    });
  }

  function cooldownDeadline(
    error: RateLimitError,
    attempt: number,
    now: number,
  ): { retryAt: number; serverStated: boolean } {
    const serverStated =
      error.retryAfterFromServer && error.source !== 'fallback';
    if (serverStated) {
      const explicit = error.retryAt;
      if (typeof explicit === 'number' && explicit > now) {
        return { retryAt: explicit, serverStated: true };
      }

      const derived = now + error.retryAfter * 1_000;
      if (Number.isFinite(derived) && derived > now) {
        return { retryAt: derived, serverStated: true };
      }
    }

    const delay = Math.min(baseBackoffMs * 2 ** attempt, maxBackoffMs);
    return {
      retryAt: now + Math.min(delay + randomJitter(), maxBackoffMs),
      serverStated: false,
    };
  }

  function longRouteCooldownError(
    request: PendingRequest,
    now: number,
  ): RateLimitError | null {
    if (request.rateLimitGroup) return null;
    if (!request.routeKey) return null;
    const circuit = routeCircuits.get(request.routeKey);
    if (!circuit || circuit.state !== 'open') return null;

    const remainingMs = circuit.retryAt - now;
    if (remainingMs <= maxBackoffMs) return null;

    return new RateLimitError(
      Math.max(1, Math.ceil(remainingMs / 1_000)),
      circuit.source !== 'fallback',
      {
        retryAt: circuit.retryAt,
        routeKey: request.routeKey,
        source: circuit.source,
      },
    );
  }

  function mayReplay(
    request: PendingRequest,
    serverStated: boolean,
    retryAt: number,
    now: number,
  ): boolean {
    if (request.rateLimitGroup) return false;
    if (request.method !== 'GET') return false;
    if (request.rateLimitReplay === 'never') return false;
    if (request.attempt >= maxRateLimitRetries) return false;
    if (request.signal?.aborted) return false;
    if (!serverStated) return true;

    const remaining = retryAt - now;
    return remaining > 0 && remaining <= maxBackoffMs;
  }

  function detachAbort(request: PendingRequest): void {
    if (!request.abortListener) return;
    request.signal?.removeEventListener?.('abort', request.abortListener);
    request.abortListener = undefined;
  }

  function queueRequest(request: PendingRequest, front = false): void {
    if (request.signal?.aborted) {
      request.reject(abortError());
      return;
    }

    const onAbort = () => {
      const index = queued.indexOf(request);
      if (index < 0) return;
      queued.splice(index, 1);
      detachAbort(request);
      request.reject(abortError());
      pump();
    };
    request.abortListener = onAbort;
    request.signal?.addEventListener?.('abort', onAbort, { once: true });
    if (front) {
      queued.unshift(request);
      return;
    }
    if (request.priority === 'background') {
      queued.push(request);
      return;
    }
    const firstBackground = queued.findIndex(
      ({ priority }) => priority === 'background',
    );
    queued.splice(
      firstBackground < 0 ? queued.length : firstBackground,
      0,
      request,
    );
  }

  function releaseAdmission(request: PendingRequest): void {
    inFlight -= 1;
    if (!request.routeKey) return;

    const remaining = (routeInFlight.get(request.routeKey) ?? 1) - 1;
    if (remaining > 0) routeInFlight.set(request.routeKey, remaining);
    else routeInFlight.delete(request.routeKey);
  }

  function settleProbe(request: PendingRequest, admission: Admission): void {
    if (admission.globalProbe) closeGlobal();
    if (admission.routeProbe && request.routeKey) {
      closeRoute(request.routeKey);
    }
    if (admission.groupProbe && request.rateLimitGroup) {
      closeGroup(request.rateLimitGroup.key, admission.groupProbe);
    }
  }

  function completeSuccess(
    request: PendingRequest,
    admission: Admission,
    value: unknown,
  ): void {
    releaseAdmission(request);
    settleProbe(request, admission);
    request.resolve(value);
    pump();
  }

  function completeFailure(
    request: PendingRequest,
    admission: Admission,
    error: unknown,
  ): void {
    releaseAdmission(request);

    if (!(error instanceof RateLimitError)) {
      settleProbe(request, admission);
      request.reject(error);
      pump();
      return;
    }

    const now = runtime.now();
    const cooldown = cooldownDeadline(error, request.attempt, now);
    const explicitGroupDeadline = request.rateLimitGroup
      ? error.retryAt
      : undefined;
    const retryAt =
      typeof explicitGroupDeadline === 'number' &&
      Number.isFinite(explicitGroupDeadline) &&
      explicitGroupDeadline > now
        ? explicitGroupDeadline
        : cooldown.retryAt;
    const { serverStated } = cooldown;
    const routeKey = request.routeKey ?? error.routeKey;
    const groupKey = request.rateLimitGroup?.key;
    const circuitSource: RateLimitSource = serverStated
      ? error.source
      : 'fallback';
    if (!request.routeKey && routeKey) request.routeKey = routeKey;

    // A failed probe must reopen the circuit it was testing. A normal request
    // opens its route when known, otherwise the origin-wide admission gate.
    if (admission.globalProbe) openGlobal(retryAt, circuitSource);
    if (admission.routeProbe && routeKey) {
      openRoute(routeKey, retryAt, circuitSource);
    }
    if (groupKey) openGroup(groupKey, retryAt, circuitSource);
    if (
      !groupKey &&
      !admission.globalProbe &&
      !admission.routeProbe &&
      !admission.groupProbe
    ) {
      if (routeKey) openRoute(routeKey, retryAt, circuitSource);
      else openGlobal(retryAt, circuitSource);
    }

    if (mayReplay(request, serverStated, retryAt, now)) {
      request.attempt += 1;
      queueRequest(request, true);
    } else if (request.signal?.aborted) {
      request.reject(abortError());
    } else {
      request.reject(error);
    }
    pump();
  }

  function dispatch(request: PendingRequest, admission: Admission): void {
    detachAbort(request);
    if (request.signal?.aborted) {
      request.reject(abortError());
      return;
    }

    recordGroupStart(request);
    inFlight += 1;
    if (request.routeKey) {
      routeInFlight.set(
        request.routeKey,
        (routeInFlight.get(request.routeKey) ?? 0) + 1,
      );
    }
    if (admission.globalProbe && globalCircuit) {
      globalCircuit.state = 'half-open';
      emit({
        scope: 'global',
        state: 'half-open',
        retryAt: globalCircuit.retryAt,
        reason: 'probe',
      });
    }
    if (admission.routeProbe && request.routeKey) {
      const circuit = routeCircuits.get(request.routeKey);
      if (circuit) {
        circuit.state = 'half-open';
        emit({
          scope: 'route',
          state: 'half-open',
          retryAt: circuit.retryAt,
          reason: 'probe',
        });
      }
    }
    if (admission.groupProbe && request.rateLimitGroup) {
      const current = groupCircuits.get(request.rateLimitGroup.key);
      if (current === admission.groupProbe) {
        admission.groupProbe.state = 'half-open';
        emit({
          scope: 'group',
          state: 'half-open',
          retryAt: admission.groupProbe.retryAt,
          reason: 'probe',
        });
      }
    }

    let sent: Promise<unknown>;
    try {
      // Called synchronously after the final abort/gate check. There is no
      // microtask gap in which queued work can abort and still reach send.
      sent = Promise.resolve(request.send());
    } catch (error) {
      completeFailure(request, admission, error);
      return;
    }

    // The slot is released by whichever comes first: the request settling, or
    // the caller giving up on it. A transport that does not honour an abort
    // keeps its promise pending, and a slot held by a promise that never
    // settles is a slot lost for the life of the process — four of those and
    // nothing dispatches again.
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      request.signal?.removeEventListener?.('abort', onAbort);
      completeFailure(request, admission, abortError());
    };
    request.signal?.addEventListener?.('abort', onAbort, { once: true });
    sent.then(
      (value) => {
        if (settled) return;
        settled = true;
        request.signal?.removeEventListener?.('abort', onAbort);
        completeSuccess(request, admission, value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        request.signal?.removeEventListener?.('abort', onAbort);
        completeFailure(request, admission, error);
      },
    );
  }

  function admissionFor(
    request: PendingRequest,
    now: number,
  ): Admission | null {
    if (
      request.priority === 'background' &&
      inFlight >= maxBackgroundConcurrent
    ) {
      return null;
    }

    // The per-route cap keeps a screen's fan-out from stampeding one handler.
    // An interactive request is never part of a fan-out, and the cap would
    // otherwise park it behind a background read of the same handler for as
    // long as that read takes — or for good, if it never returns.
    if (
      request.priority === 'background' &&
      request.routeKey &&
      (routeInFlight.get(request.routeKey) ?? 0) >= maxPerRoute
    ) {
      return null;
    }

    if (!groupHasCapacity(request, now)) return null;

    let globalProbe = false;
    if (globalCircuit) {
      if (globalCircuit.state === 'half-open') return null;
      if (globalCircuit.retryAt > now) {
        scheduleWake(globalCircuit.retryAt);
        return null;
      }
      globalProbe = true;
    }

    let groupProbe: Circuit | null = null;
    if (request.rateLimitGroup) {
      const circuit = groupCircuits.get(request.rateLimitGroup.key);
      if (circuit) {
        if (circuit.state === 'half-open') return null;
        if (circuit.retryAt > now) {
          scheduleWake(circuit.retryAt);
          return null;
        }
        groupProbe = circuit;
      }
    }

    let routeProbe = false;
    if (request.routeKey) {
      const circuit = routeCircuits.get(request.routeKey);
      if (circuit) {
        if (circuit.state === 'half-open') return null;
        if (circuit.retryAt > now) {
          scheduleWake(circuit.retryAt);
          return null;
        }
        routeProbe = true;
      }
    }

    return { globalProbe, routeProbe, groupProbe };
  }

  function pump(): void {
    if (queued.length === 0) {
      clearWakeTimer();
      return;
    }

    // A later state change can extend a deadline. Recompute the next wake from
    // the current circuits instead of trusting the previous timer.
    clearWakeTimer();
    while (inFlight < maxConcurrent) {
      const now = runtime.now();
      let selectedIndex = -1;
      let selectedAdmission: Admission | null = null;

      for (let index = 0; index < queued.length; index += 1) {
        const request = queued[index];
        if (request.signal?.aborted) {
          queued.splice(index, 1);
          index -= 1;
          detachAbort(request);
          request.reject(abortError());
          continue;
        }

        const localRateLimit = longRouteCooldownError(request, now);
        if (localRateLimit) {
          queued.splice(index, 1);
          index -= 1;
          detachAbort(request);
          request.reject(localRateLimit);
          continue;
        }

        const admission = admissionFor(request, now);
        if (!admission) continue;
        selectedIndex = index;
        selectedAdmission = admission;
        break;
      }

      if (selectedIndex < 0 || !selectedAdmission) return;
      const [request] = queued.splice(selectedIndex, 1);
      dispatch(request, selectedAdmission);
    }
  }

  function groupAvailability(
    group: RequestRateLimitGroup,
    requestClass: ScheduledRequestClass = 'mutation',
  ): RequestGroupAvailability {
    if (!validRateLimitGroup(group)) {
      return { admitsNow: false, nextEligibleAt: null };
    }

    const now = runtime.now();
    let blocked = false;
    let nextEligibleAt: number | null = null;
    const holdUntil = (at: number | null): void => {
      if (at === null) return;
      blocked = true;
      if (nextEligibleAt === null || at > nextEligibleAt) nextEligibleAt = at;
    };

    // The same holds `groupHasCapacity` admits on, so what the UI reports and
    // what the pool does agree.
    const starts = activeGroupStarts(group, now);
    holdUntil(groupWindowHold(starts, group));
    holdUntil(backgroundWindowHold(starts, group, requestClass));

    for (const circuit of [globalCircuit, groupCircuits.get(group.key)]) {
      if (!circuit) continue;
      // A half-open circuit is released by the probe's result, not a deadline.
      if (circuit.state === 'half-open') blocked = true;
      else if (circuit.retryAt > now) holdUntil(circuit.retryAt);
    }

    // Work already waiting in this group goes first, and the pool admits at
    // most `maxConcurrent` at a time — fewer for a background read, which may
    // not take the interactive lane. Neither has a deadline to count down.
    const poolCap =
      defaultPriorityFor(requestClass) === 'interactive'
        ? maxConcurrent
        : maxBackgroundConcurrent;
    if (
      inFlight >= poolCap ||
      queued.some(({ rateLimitGroup }) => rateLimitGroup?.key === group.key)
    ) {
      blocked = true;
    }

    return { admitsNow: !blocked, nextEligibleAt };
  }

  return {
    schedule<T>(
      send: () => Promise<T>,
      options?: ScheduleRequestOptions | string,
    ): Promise<T> {
      const normalized = normalizeOptions(options);
      if (normalized.signal?.aborted) {
        return Promise.reject(abortError());
      }

      if (
        normalized.rateLimitGroup &&
        !validRateLimitGroup(normalized.rateLimitGroup)
      ) {
        return Promise.reject(new InvalidRequestRateLimitGroupError());
      }

      const maxQueued = normalized.rateLimitGroup?.maxQueued;
      if (
        maxQueued !== undefined &&
        queued.filter(
          ({ rateLimitGroup }) =>
            rateLimitGroup?.key === normalized.rateLimitGroup?.key,
        ).length >= maxQueued
      ) {
        return Promise.reject(new AdmissionQueueFullError());
      }

      return new Promise<T>((resolve, reject) => {
        const request: PendingRequest = {
          send,
          method: normalized.method,
          routeKey: normalized.routeKey,
          signal: normalized.signal,
          rateLimitReplay: normalized.rateLimitReplay,
          rateLimitGroup: normalized.rateLimitGroup,
          requestClass: normalized.requestClass,
          priority: normalized.priority,
          attempt: 0,
          resolve: (value) => resolve(value as T),
          reject,
        };
        queueRequest(request);
        pump();
      });
    },
    groupAvailability,
  };
}

const coreRequestScheduler = createRequestScheduler({
  onTransition: ({ scope, state, retryAt }) => {
    const deadline = retryAt ? ` retryAt=${retryAt}` : '';
    logDebug(`[api] scheduler ${scope} ${state}${deadline}`);
  },
});

/** Run a core API request through the app-wide admission scheduler. */
export function scheduleRequest<T>(
  send: () => Promise<T>,
  options?: ScheduleRequestOptions | string,
): Promise<T> {
  return coreRequestScheduler.schedule(send, options);
}

/** Read the core pool's current standing for one rate-limit group. */
export function requestGroupAvailability(
  group: RequestRateLimitGroup,
  requestClass?: ScheduledRequestClass,
): RequestGroupAvailability {
  return coreRequestScheduler.groupAvailability(group, requestClass);
}
