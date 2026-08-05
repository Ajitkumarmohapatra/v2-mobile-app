import { useCallback, useEffect, useRef, useState } from 'react';

import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useWealthKycStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { getKycStatusOutcome } from '@/lib/wealth/kyc-flow';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import { useWealthKycSessionStore } from '@/store/wealth';

const FLOW = 'wealth_kyc';
const MAX_STATUS_FAILURES = 5;

/**
 * @param investmentOrderId The order this verification belongs to. Both exits
 * land on that order's DigiLocker screen — it owns what happens next, and the
 * only difference between finishing and cancelling is whether we come back
 * expecting a result (`awaitingExternalReturn`), not where we come back to.
 */
export function useKycRedirectFlow(investmentOrderId: string) {
  const session = useWealthKycSessionStore((state) => state.session);
  const hydrated = useWealthKycSessionStore((state) => state._hasHydrated);
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);
  const closed = useRef(false);
  const failures = useRef(0);
  const [statusError, setStatusError] = useState<string>();

  const url = session.redirectUrl;
  const validUrl = Boolean(url?.startsWith('https://'));
  const status = useWealthKycStatusQuery({
    enabled: hydrated && validUrl,
    refetchInterval: hydrated && validUrl ? WEALTH_STATUS_POLL_MS : false,
  });

  const exitToDigilocker = useCallback(() => {
    returnToScreen(
      investmentOrderId
        ? sipInvestmentOrderRoute(
            AppRoute.WealthKycDigilocker,
            investmentOrderId,
          )
        : href(AppRoute.WealthKycDigilocker),
    );
  }, [investmentOrderId]);

  const finish = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: true });
    exitToDigilocker();
  }, [exitToDigilocker, setSession]);

  const cancel = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: false });
    exitToDigilocker();
  }, [exitToDigilocker, setSession]);

  useEffect(() => {
    if (!status.data) return;
    failures.current = 0;
    setStatusError(undefined);
    setSession({
      lastStatus: status.data.status,
      completedSteps: status.data.completedSteps,
    });
    if (getKycStatusOutcome(status.data.status) !== 'pending') finish();
  }, [finish, setSession, status.data]);

  useEffect(() => {
    if (!status.error) return;
    failures.current += 1;
    logApiError(status.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_redirect',
      action: 'poll_status',
      safePayload: { consecutive_failures: failures.current },
    });
    if (failures.current >= MAX_STATUS_FAILURES) {
      setStatusError(
        "We couldn't refresh your KYC status. Close this page and retry.",
      );
    }
  }, [status.error]);

  return {
    url: validUrl ? url : null,
    title:
      session.nextStep === 'ESIGN_REDIRECT' ? 'Complete e-sign' : 'DigiLocker',
    finish,
    cancel,
    statusError,
  };
}
