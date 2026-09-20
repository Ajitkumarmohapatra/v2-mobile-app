import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  getSipOrderOutcome,
  isSipOrderDecided,
  type SipOrderOutcome,
} from '@/api/services/wealth/sip-status-policy';
import {
  watchInvestmentOrder,
  type OrderWatchVerdict,
} from '@/hooks/wealth/sip/invest/confirm/order-outcome-watch';
import { isQueryUnavailable } from '@/lib/http';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

export interface SipOrderOutcomeState {
  outcome: SipOrderOutcome;
  status: string | null;
  loading: boolean;
  error: boolean;
  polling: boolean;
  pollTimedOut: boolean;
  retry: () => void;
}

export function useSipOrderOutcome(
  investmentOrderId: string,
): SipOrderOutcomeState {
  const queryClient = useQueryClient();
  const [verdict, setVerdict] = useState<OrderWatchVerdict | null>(null);
  const query = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });

  const status = query.data?.status ?? null;
  const outcome = getSipOrderOutcome(status);
  const shouldPoll =
    Boolean(investmentOrderId) &&
    !isSipOrderDecided(status) &&
    verdict === null;
  const readFailed =
    verdict === 'unreadable' || (!shouldPoll && isQueryUnavailable(query));

  useEffect(() => {
    if (!shouldPoll) return;
    return watchInvestmentOrder(queryClient, investmentOrderId, setVerdict);
  }, [investmentOrderId, queryClient, shouldPoll]);

  const retry = useCallback(() => setVerdict(null), []);

  return {
    outcome,
    status: status == null ? null : String(status),
    loading: query.data === undefined && query.isLoading,
    error: readFailed || (query.isSuccess && query.data === undefined),
    polling: shouldPoll,
    pollTimedOut: verdict === 'timed_out' && outcome === 'settling',
    retry,
  };
}
