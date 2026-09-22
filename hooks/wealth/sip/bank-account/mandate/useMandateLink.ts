import {
  WEALTH_QUERY_KEYS,
  consumeMandateLink,
  useMandateLinkQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { readBankAccountNotVerifiedError } from '@/lib/wealth/bank-verification-status';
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

export type MandateLinkProblem = MandateLinkFailure | 'unopenable';

const RETRYABLE: ReadonlySet<MandateLinkProblem> = new Set([
  'failed',
  'offline',
  'unopenable',
]);

export interface UseMandateLink {
  link: MandateLink | null;
  loading: boolean;
  problem: MandateLinkProblem | null;
  retryable: boolean;
  message: string | undefined;
  retry: () => Promise<void>;
}

export interface UseMandateLinkOptions {
  enabled?: boolean;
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
    case 'bank_not_verified':
      return (
        readBankAccountNotVerifiedError(cause)?.verification.message?.trim() ||
        MANDATE_LINK_COPY.bankNotVerified
      );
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

export function useMandateLink(
  investmentOrderId: string,
  options?: UseMandateLinkOptions,
): UseMandateLink {
  const enabled = (options?.enabled ?? true) && Boolean(investmentOrderId);
  const consumeOnRead = options?.consumeOnRead ?? false;
  const queryClient = useQueryClient();

  const [heldLink, setHeldLink] = useState<MandateLink | null>(null);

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
    if (cached && !cached.link)
      consumeMandateLink(queryClient, investmentOrderId);
  }, [consumeOnRead, enabled, investmentOrderId, queryClient]);

  // The first link seen is held for the rest of the mount (the query stands
  // down once it is), so a later refetch can never swap it under the user.
  const data = query.data;
  if (data?.link && !heldLink) setHeldLink(data.link);
  useEffect(() => {
    if (!data?.link || !consumeOnRead) return;
    consumeMandateLink(queryClient, investmentOrderId);
  }, [consumeOnRead, data, investmentOrderId, queryClient]);

  const bankNotVerified = useMemo(
    () => readBankAccountNotVerifiedError(query.error),
    [query.error],
  );
  const problem: MandateLinkProblem | null = useMemo(() => {
    if (heldLink) return null;
    if (query.isError) {
      if (bankNotVerified) return 'bank_not_verified';
      return classifyMandateLinkFailure(getErrorStatus(query.error));
    }
    if (query.data && !query.data.link) return 'unopenable';
    return null;
  }, [bankNotVerified, heldLink, query.data, query.error, query.isError]);

  useEffect(() => {
    if (!problem || reported.current) return;
    reported.current = true;
    logApiError(query.error ?? `mandate_link_${problem}`, {
      api: LINK_API,
      flow: FLOW,
      screen: 'mandate_authorize',
      action: 'request_link',
      detail: bankNotVerified
        ? `failure_code=${bankNotVerified.verification.failureCode ?? 'none'}`
        : undefined,
      safePayload: {
        investment_order_id: investmentOrderId,
        problem,
        raw_url_present: Boolean(query.data?.rawUrl),
      },
    });
    haptics.error();
  }, [
    bankNotVerified,
    investmentOrderId,
    problem,
    query.data?.rawUrl,
    query.error,
  ]);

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
