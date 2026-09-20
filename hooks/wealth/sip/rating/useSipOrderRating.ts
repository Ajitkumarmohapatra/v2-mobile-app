import {
  useInvestmentOrderQuery,
  useRateSipMutation,
} from '@/api/queries/wealth/useWealthQueries';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { useCallback, useEffect, useState } from 'react';

const OPEN_DELAY_MS = 2000;

export function useSipOrderRating(
  investmentOrderId: string,
  options: { enabled: boolean },
) {
  const orderQuery = useInvestmentOrderQuery(investmentOrderId);
  const { mutateAsync: rateSip, isPending: submitting } = useRateSipMutation();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string>();

  const unrated = orderQuery.data?.rating == null;
  const shouldAsk =
    options.enabled && orderQuery.isSuccess && unrated && !asked;

  useEffect(() => {
    if (!shouldAsk) return;
    const timer = setTimeout(() => {
      setAsked(true);
      setOpen(true);
    }, OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [shouldAsk]);

  const dismiss = useCallback(() => setOpen(false), []);

  const submit = useCallback(
    async (rating: number, comment: string) => {
      setError(undefined);
      try {
        await rateSip({
          investmentOrderId,
          payload: comment ? { rating, comment } : { rating },
        });
        haptics.success();
        setOpen(false);
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/investment-order/:id/rating',
          flow: 'wealth_sip_order',
          screen: 'sip_order_live',
          action: 'rate',
          safePayload: { rating, has_comment: comment.length > 0 },
        });
        setError(errorCopy(cause));
        haptics.error();
      }
    },
    [investmentOrderId, rateSip],
  );

  return { open, submitting, error, submit, dismiss };
}
