import { WEALTH_KYC_REDIRECT_POLL_MS } from '@/api/poll-intervals';
import { useWealthKycStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { isKycJourneyTerminal } from '@/lib/wealth/kyc-flow';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import { useWealthKycSessionStore } from '@/store/wealth';
import { useCallback, useEffect, useRef, useState } from 'react';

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
  // Backstop only. The journey closes itself when core-server redirects to its
  // return URL (see `getKycRedirectCompletionParams`); this is here for the
  // provider that never gets there, so it may run slowly.
  const status = useWealthKycStatusQuery({
    enabled: hydrated && validUrl,
    refetchInterval: hydrated && validUrl ? WEALTH_KYC_REDIRECT_POLL_MS : false,
  });

  const exitToDigilocker = useCallback(() => {
    returnToScreen(
      investmentOrderId
        ? sipOrderScopedRoute(AppRoute.WealthKycDigilocker, investmentOrderId)
        : href(AppRoute.WealthKycDigilocker),
    );
  }, [investmentOrderId]);

  /**
   * Both exits come back *unreconciled*, and that is the point.
   *
   * Neither of them knows the KYC outcome — not even this one, because
   * core-server's e-sign callback can hand the WebView its return URL a beat
   * before the provider's own record settles. Only the screen we land on may
   * decide, and only after it has asked. Cancelling used to answer for it by
   * clearing the flag, which is how a user who finished DigiLocker and then
   * closed the page was shown "Continue to DigiLocker" again.
   *
   * The one thing these two do know is how far the browser got, and that is
   * what they record.
   */
  const finish = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: true, journeyCompleted: true });
    exitToDigilocker();
  }, [exitToDigilocker, setSession]);

  const cancel = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: true, journeyCompleted: false });
    exitToDigilocker();
  }, [exitToDigilocker, setSession]);

  // A fresh reading clears the failure budget's message in the same frame.
  const [clearedFor, setClearedFor] = useState(status.data);
  if (status.data && clearedFor !== status.data) {
    setClearedFor(status.data);
    setStatusError(undefined);
  }

  useEffect(() => {
    if (!status.data) return;
    failures.current = 0;
    setSession({
      lastStatus: status.data.status,
      completedSteps: status.data.completedSteps,
    });
    // Only a verdict may close this view. `esign_required` reads as progress
    // but is mid-journey — core-server is redirecting this very WebView to the
    // e-sign page as it reports it, and closing on it took the user out one
    // step short of a finished KYC, every single time.
    if (isKycJourneyTerminal(status.data.status)) finish();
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
