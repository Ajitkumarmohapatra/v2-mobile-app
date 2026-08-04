import { useCallback, useEffect, useRef } from 'react';
import { AppState, BackHandler, type AppStateStatus } from 'react-native';

import { useFocusEffect } from 'expo-router';

import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { AppRoute, href } from '@/lib/routes';
import { resolveMandateAuthorizationReturn } from '@/lib/wealth/mandate-status';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import { useWealthMandateSessionStore } from '@/store/wealth';

/**
 * Drives the in-app authorization page for a bank mandate.
 *
 * This screen owns only the provider hand-off. The focused mandate screen owns
 * status polling after this page closes, so two mounted screens can never poll
 * the same investment order together.
 */
export function useMandateAuthorizeFlow(investmentOrderId: string) {
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);

  const closed = useRef(false);
  const returnCheckInFlight = useRef(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const { refetch: refetchMandateStatus } = useMandateStatusQuery(
    investmentOrderId,
    { enabled: false, retry: false },
  );

  const url = session.redirectUrl;
  // Only an https page may be rendered — see getInAppNavigationAction.
  const validUrl = Boolean(
    investmentOrderId &&
    session.investmentOrderId === investmentOrderId &&
    url?.startsWith('https://'),
  );

  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    // The link is spent the moment this page has been opened — the bank's
    // token is single-use. Dropping it means nothing can render a dead page
    // later; the mandate screen fetches a fresh one for every re-open.
    const liveSession = useWealthMandateSessionStore.getState().session;
    if (liveSession.investmentOrderId === investmentOrderId) {
      setSession({ redirectUrl: null });
    }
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

  const checkStatusAfterExternalReturn = useCallback(async () => {
    if (
      closed.current ||
      returnCheckInFlight.current ||
      !investmentOrderId ||
      !validUrl
    ) {
      return;
    }

    returnCheckInFlight.current = true;
    try {
      const result = await refetchMandateStatus();
      if (!result.isSuccess) return;

      const decision = resolveMandateAuthorizationReturn(result.data?.status);
      if (!decision.status) return;

      setSession({
        investmentOrderId,
        status: decision.status,
        failureReason: result.data?.failureReason ?? null,
      });

      if (decision.shouldClose) close();
    } finally {
      returnCheckInFlight.current = false;
    }
  }, [close, investmentOrderId, refetchMandateStatus, setSession, validUrl]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;
      appState.current = nextState;

      if (
        nextState === 'active' &&
        (previousState === 'background' || previousState === 'inactive')
      ) {
        void checkStatusAfterExternalReturn();
      }
    });

    return () => subscription.remove();
  }, [checkStatusAfterExternalReturn]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          close();
          return true;
        },
      );
      return () => subscription.remove();
    }, [close]),
  );

  useEffect(() => {
    return () => {
      const liveSession = useWealthMandateSessionStore.getState().session;
      if (liveSession.investmentOrderId === investmentOrderId) {
        setSession({ redirectUrl: null });
      }
    };
  }, [investmentOrderId, setSession]);

  return {
    url: validUrl ? url : null,
    close,
  };
}
