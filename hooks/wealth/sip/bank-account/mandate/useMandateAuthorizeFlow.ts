import { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

import { useFocusEffect } from 'expo-router';

import { returnToScreen } from '@/lib/navigation/back-routing';
import { AppRoute, href } from '@/lib/routes';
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
