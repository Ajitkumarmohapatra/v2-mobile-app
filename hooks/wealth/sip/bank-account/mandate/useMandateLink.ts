import {
  WEALTH_QUERY_KEYS,
  consumeMandateLink,
  useMandateLinkQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { MANDATE_LINK_COPY } from '@/lib/wealth/mandate-copy';
import {
  classifyMandateLinkFailure,
  type MandateLinkFailure,
} from '@/lib/wealth/mandate-status';
import type { MandateLink } from '@/lib/wealth/mandate-url';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const FLOW = 'wealth_mandate';
const LINK_API = 'wealth/investment-order/:id/mandate/url';

/**
 * Why there is no link to open.
 *
 * `unopenable` is deliberately distinct from the transport failures: the request
 * succeeded and the body carried *something*, we just could not make a link out
 * of it. Collapsing the two is what made a delivered link indistinguishable from
 * a missing one on screen.
 */
export type MandateLinkProblem = MandateLinkFailure | 'unopenable';

/**
 * Problems another attempt can actually fix.
 *
 * `conflict` and `not_found` cannot: a 409 means core-server will not issue a
 * link for this mandate's current state, and a 404 is about the order or its
 * bank, not the link. Offering "try again" on either is a button that can only
 * reproduce the same answer — the way forward is to re-read the state that
 * caused it, which the init screen already owns.
 */
const RETRYABLE: ReadonlySet<MandateLinkProblem> = new Set([
  'failed',
  'offline',
  'unopenable',
]);

export interface UseMandateLink {
  /** The link to open, once there is one. Null while loading or failed. */
  link: MandateLink | null;
  loading: boolean;
  problem: MandateLinkProblem | null;
  /** True when asking again could plausibly produce a link. */
  retryable: boolean;
  /** One line for the user. Undefined when there is nothing wrong. */
  message: string | undefined;
  /** Ask for a fresh link. Always a new request — the token is single-use. */
  retry: () => Promise<void>;
}

export interface UseMandateLinkOptions {
  /** Hold the request until the caller genuinely wants a link. */
  enabled?: boolean;
  /**
   * Drop the link from the query cache as soon as it is read.
   *
   * Set by the screen that *opens* the link. The bank's token is single-use, so
   * once a WebView has loaded it nothing else may ever read it back.
   */
  consumeOnRead?: boolean;
}

function describe(problem: MandateLinkProblem, cause: unknown): string {
  switch (problem) {
    case 'unopenable':
      return MANDATE_LINK_COPY.unopenable;
    case 'conflict':
      return MANDATE_LINK_COPY.conflict;
    case 'not_found':
      return MANDATE_LINK_COPY.bankUnusable;
    case 'offline':
      return errorCopy(cause, {
        api: LINK_API,
        fallback: MANDATE_LINK_COPY.offline,
      });
    case 'failed':
    default:
      return errorCopy(cause, {
        api: LINK_API,
        fallback: MANDATE_LINK_COPY.failed,
      });
  }
}

/**
 * This order's AutoPay authorization link.
 *
 * The link is never stored, never persisted, and never handed between screens.
 * Whoever needs one asks for one here; core-server returns the *existing*
 * mandate while it is CREATED or SUBMITTED and only re-authorises it, so asking
 * again never creates a second mandate — and asking is the only safe way to open
 * a bank page, because the token in the link dies on first use.
 *
 * That is the whole fix for "Link unavailable": there is no longer a window in
 * which one screen's cleanup, poll or focus effect can clear the link another
 * screen is about to render.
 */
export function useMandateLink(
  investmentOrderId: string,
  options?: UseMandateLinkOptions,
): UseMandateLink {
  const enabled = (options?.enabled ?? true) && Boolean(investmentOrderId);
  const consumeOnRead = options?.consumeOnRead ?? false;
  const queryClient = useQueryClient();

  /**
   * The link this hook has handed out.
   *
   * Latched in local state so removing the cache entry below cannot pull the
   * link back out from under the screen rendering it — the exact shape of bug
   * this rewrite exists to remove, just one layer down.
   */
  const [heldLink, setHeldLink] = useState<MandateLink | null>(null);

  // Stops asking the moment there is a link to hand out, so consuming the cache
  // entry cannot make an still-mounted observer re-request a second one.
  const query = useMandateLinkQuery(investmentOrderId, {
    enabled: enabled && !heldLink,
  });
  const reported = useRef(false);

  const primed = useRef(false);
  useEffect(() => {
    if (!consumeOnRead || primed.current || !enabled) return;
    primed.current = true;
    const cached = queryClient.getQueryData<{ link: MandateLink | null }>(
      WEALTH_QUERY_KEYS.mandateLink(investmentOrderId),
    );
    if (!cached?.link) consumeMandateLink(queryClient, investmentOrderId);
  }, [consumeOnRead, enabled, investmentOrderId, queryClient]);

  const data = query.data;
  useEffect(() => {
    if (!data?.link) return;
    setHeldLink((current) => current ?? data.link);
    if (consumeOnRead) consumeMandateLink(queryClient, investmentOrderId);
  }, [consumeOnRead, data, investmentOrderId, queryClient]);

  const problem: MandateLinkProblem | null = useMemo(() => {
    if (heldLink) return null;
    if (query.isError) {
      return classifyMandateLinkFailure(getErrorStatus(query.error));
    }
    // A 200 whose body carried a link we cannot open. Distinct from an error,
    // and the only case where "no link" is genuinely the server's answer.
    if (query.data && !query.data.link) return 'unopenable';
    return null;
  }, [heldLink, query.data, query.error, query.isError]);

  useEffect(() => {
    if (!problem || reported.current) return;
    reported.current = true;
    logApiError(query.error ?? `mandate_link_${problem}`, {
      api: LINK_API,
      flow: FLOW,
      screen: 'mandate_authorize',
      action: 'request_link',
      safePayload: {
        investment_order_id: investmentOrderId,
        problem,
        // The body said *something*; recording that it was unusable is what
        // separates a backend that never sent a link from a client that could
        // not read the one it was sent.
        raw_url_present: Boolean(query.data?.rawUrl),
      },
    });
    haptics.error();
  }, [investmentOrderId, problem, query.data?.rawUrl, query.error]);

  const { refetch } = query;
  const retry = useCallback(async () => {
    reported.current = false;
    setHeldLink(null);
    consumeMandateLink(queryClient, investmentOrderId);
    await refetch();
  }, [investmentOrderId, queryClient, refetch]);

  return {
    link: heldLink ?? data?.link ?? null,
    loading: enabled && query.isFetching && !heldLink,
    problem,
    retryable: problem != null && RETRYABLE.has(problem),
    message: problem ? describe(problem, query.error) : undefined,
    retry,
  };
}
