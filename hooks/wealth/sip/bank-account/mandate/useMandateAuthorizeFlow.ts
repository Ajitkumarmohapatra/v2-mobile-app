import { useCallback, useEffect, useRef, useState } from 'react';

import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import { useWealthMandateSessionStore } from '@/store/wealth';

const FLOW = 'wealth_mandate';
const MAX_STATUS_FAILURES = 5;
const APPROVED = 'APPROVED';
const SETTLED = new Set([APPROVED, 'REJECTED', 'CANCELLED']);

/**
 * Drives the in-app authorization page for a bank mandate.
 *
 * The bank decides the outcome, not the page: we keep polling the mandate
 * status and close as soon as it settles, so dismissing the browser proves
 * nothing either way.
 */
export function useMandateAuthorizeFlow(investmentOrderId: string) {
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);

  const closed = useRef(false);
  const failures = useRef(0);
  const [statusError, setStatusError] = useState<string>();

  const url = session.redirectUrl;
  // Only an https page may be rendered — see getInAppNavigationAction.
  const validUrl = Boolean(url?.startsWith('https://'));

  const status = useMandateStatusQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId) && validUrl,
    refetchInterval: 2500,
  });

  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    // The link is spent the moment this page has been opened — the bank's
    // token is single-use. Dropping it means nothing can render a dead page
    // later; the mandate screen fetches a fresh one for every re-open.
    setSession({ redirectUrl: null });
    // Back to this order's mandate screen, which owns the outcome — never a
    // pop, which lands wherever the authorization page happened to be opened
    // from.
    returnToScreen(
      investmentOrderId
        ? sipInvestmentOrderRoute(
            AppRoute.SipBankAccountMandate,
            investmentOrderId,
          )
        : href(AppRoute.Home),
    );
  }, [investmentOrderId, setSession]);

  useEffect(() => {
    const polled = status.data?.status?.toUpperCase();
    if (!polled) return;
    failures.current = 0;
    setStatusError(undefined);
    setSession({
      investmentOrderId: investmentOrderId || null,
      status: polled,
      failureReason: status.data?.failureReason ?? null,
    });
    // The mandate screen behind this one owns what happens next.
    if (SETTLED.has(polled)) close();
  }, [close, investmentOrderId, setSession, status.data]);

  useEffect(() => {
    if (!status.error) return;
    failures.current += 1;
    logApiError(status.error, {
      api: 'wealth/investment-order/:id/mandate/status',
      flow: FLOW,
      screen: 'mandate_authorize',
      action: 'poll_status',
      safePayload: { consecutive_failures: failures.current },
    });
    if (failures.current >= MAX_STATUS_FAILURES) {
      setStatusError(
        "We couldn't refresh your AutoPay status. Close this page and retry.",
      );
    }
  }, [status.error]);

  return {
    url: validUrl ? url : null,
    statusError,
    close,
    refreshStatus: status.refetch,
  };
}
