import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { WEALTH_PAYMENT_REDIRECT_POLL_MS } from '@/api/poll-intervals';
import { WealthPaymentStatus } from '@/api/types/wealth';
import {
  NewPaymentConfirmationDialog,
  PaymentCheckoutOverlay,
} from '@/components/app/wealth/sip/payment/payment-checkout-overlay';
import { PaymentStateScreen } from '@/components/app/wealth/sip/payment/payment-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBackHandler } from '@/hooks/shared';
import { useMandateBank } from '@/hooks/wealth/sip/bank-account/mandate';
import { useExternalReturnRecheck } from '@/hooks/wealth/sip/payment/useExternalReturnRecheck';
import {
  PAYMENT_LINK_API,
  usePaymentLink,
  type PaymentLinkTrigger,
} from '@/hooks/wealth/sip/payment/usePaymentLink';
import { usePaymentSession } from '@/hooks/wealth/sip/payment/usePaymentSession';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, sipOrderLiveRoute } from '@/lib/routes';
import { openSupportWhatsApp } from '@/lib/support';
import type { MandateLink as PaymentLink } from '@/lib/wealth/mandate-url';
import { getPaymentRedirectCompletionParams } from '@/lib/wealth/payment-redirect-completion';
import {
  buildPaymentActions,
  PAYMENT_COPY,
  PAYMENT_LINK_UNCHANGED_LINE,
  paymentLinkValidityLine,
} from '@/lib/wealth/payment-screen-model';
import { isTerminalPaymentPhase } from '@/lib/wealth/payment-status';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen, startNewSip } from '@/lib/wealth/sip-navigation';
import { sipSetupStepBackHref } from '@/lib/wealth/sip-setup-back';
import { getSipStageModel } from '@/lib/wealth/sip-stage';
import { useAuthRequiredStore } from '@/store/auth';
import {
  clearPaymentHandoff,
  readConsentPaymentSession,
  rememberPaymentHandoff,
} from '@/store/wealth';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

const FLOW = 'wealth_sip_payment';
const SCREEN = 'sip_payment';
const CHECKOUT_STALL_TICKS = 3;

const PAYING_IN_BROWSER_LINE =
  "Your payment page is open in your browser. Finish it there — we'll pick the result up here.";
const OPENS_OUTSIDE_APP_LINE =
  'This payment page opens outside the app. Come back here when you are done and we will check it.';

const OUTSTANDING_PAYMENT_STATUSES: ReadonlySet<WealthPaymentStatus> = new Set([
  WealthPaymentStatus.PENDING,
  WealthPaymentStatus.INITIATED,
  WealthPaymentStatus.APPROVED,
  WealthPaymentStatus.SUCCESS,
]);

type CheckoutDismissal =
  'user' | 'callback' | 'resolved' | 'stale' | 'fatal' | 'notice' | 'browser';

type PaymentLinkState = ReturnType<typeof usePaymentLink>;

function usePersistedPaymentHandoff(investmentOrderId: string) {
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [launchedInBrowser, setLaunchedInBrowser] = useState(false);
  const seededOrderId = useRef<string | null>(null);

  useEffect(() => {
    if (!investmentOrderId || seededOrderId.current === investmentOrderId) {
      return;
    }
    seededOrderId.current = investmentOrderId;
    const persisted = readConsentPaymentSession(investmentOrderId);
    setLaunchedAt(persisted?.launchedAt ?? null);
    setLaunchedInBrowser(persisted?.hasLaunchedApp ?? false);
  }, [investmentOrderId]);

  const remember = useCallback(
    (inBrowser: boolean) => {
      const now = Date.now();
      setLaunchedAt(now);
      if (inBrowser) setLaunchedInBrowser(true);
      rememberPaymentHandoff(investmentOrderId, inBrowser, now);
    },
    [investmentOrderId],
  );

  const clear = useCallback(() => {
    setLaunchedAt(null);
    setLaunchedInBrowser(false);
    clearPaymentHandoff(investmentOrderId);
  }, [investmentOrderId]);

  return { launchedAt, launchedInBrowser, remember, clear };
}

function usePaymentCheckout({
  checkout,
  setCheckout,
  setStalled,
  issuedAt,
  paymentStatus,
  paymentSucceeded,
  terminal,
  linkFresh,
  handoffAt,
}: {
  checkout: PaymentLink | null;
  setCheckout: (checkout: PaymentLink | null) => void;
  setStalled: (stalled: boolean) => void;
  issuedAt: number | null;
  paymentStatus: WealthPaymentStatus | null;
  paymentSucceeded: boolean;
  terminal: boolean;
  linkFresh: boolean;
  handoffAt: number | null;
}) {
  const openedAt = useRef<number | null>(null);
  const navigations = useRef(0);
  const interceptSource = useRef<'should_start' | 'nav_state'>('should_start');
  const seenPostback = useRef(false);

  const matchReturn = useCallback((url: string) => {
    navigations.current += 1;
    const params = getPaymentRedirectCompletionParams(url);
    if (!params) return null;
    interceptSource.current = seenPostback.current
      ? 'nav_state'
      : 'should_start';
    seenPostback.current = true;
    return params;
  }, []);

  const open = useCallback(
    (target: PaymentLink) => {
      openedAt.current = Date.now();
      navigations.current = 0;
      seenPostback.current = false;
      setStalled(false);
      setCheckout(target);
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_CHECKOUT_OPENED, {
        link_age_seconds:
          issuedAt === null ? null : Math.round((Date.now() - issuedAt) / 1000),
      });
    },
    [issuedAt, setCheckout, setStalled],
  );

  const close = useCallback(
    (reason: CheckoutDismissal) => {
      const opened = openedAt.current;
      if (opened === null) return;
      openedAt.current = null;
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_CHECKOUT_DISMISSED, {
        reason,
        seconds_open: Math.round((Date.now() - opened) / 1000),
      });
      setStalled(false);
      setCheckout(null);
    },
    [setCheckout, setStalled],
  );

  useEffect(() => {
    if (!checkout || (!paymentSucceeded && !terminal)) return;
    close('resolved');
  }, [checkout, close, paymentSucceeded, terminal]);

  useEffect(() => {
    if (!checkout || linkFresh || paymentSucceeded || terminal) return;
    close('stale');
  }, [checkout, close, linkFresh, paymentSucceeded, terminal]);

  const paymentStatusRef = useRef(paymentStatus);
  paymentStatusRef.current = paymentStatus;

  useEffect(() => {
    if (!checkout || handoffAt !== null) return;
    let quietTicks = 0;
    let reported = false;
    let lastNavigations = navigations.current;
    let lastStatus = paymentStatusRef.current;

    const timer = setInterval(() => {
      if (
        navigations.current !== lastNavigations ||
        paymentStatusRef.current !== lastStatus
      ) {
        lastNavigations = navigations.current;
        lastStatus = paymentStatusRef.current;
        quietTicks = 0;
        return;
      }
      quietTicks += 1;
      if (quietTicks < CHECKOUT_STALL_TICKS || reported) return;
      reported = true;
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_CHECKOUT_STALLED, {
        ticks: quietTicks,
        payment_status: paymentStatusRef.current,
      });
      setStalled(true);
    }, WEALTH_PAYMENT_REDIRECT_POLL_MS);

    return () => clearInterval(timer);
  }, [checkout, handoffAt, setStalled]);

  const completionAnalytics = useCallback(
    () => ({
      source: interceptSource.current,
      navigations: navigations.current,
    }),
    [],
  );

  const navigationCount = useCallback(() => navigations.current, []);

  return {
    open,
    close,
    matchReturn,
    completionAnalytics,
    navigationCount,
  };
}

function usePaymentLinkRequest({
  investmentOrderId,
  orderStatus,
  phase,
  handoffAt,
  link,
  clearHandoff,
  setReadsEnabled,
  openCheckout,
}: {
  investmentOrderId: string;
  orderStatus: string;
  phase: ReturnType<typeof usePaymentSession>['phase'];
  handoffAt: number | null;
  link: PaymentLinkState;
  clearHandoff: () => void;
  setReadsEnabled: (enabled: boolean) => void;
  openCheckout: (target: PaymentLink) => void;
}) {
  const {
    link: heldLink,
    problem,
    requesting: linkRequesting,
    unchanged,
    request: requestPaymentLink,
    discard,
  } = link;
  const shouldOpenCheckout = useRef(false);
  const queuedTrigger = useRef<PaymentLinkTrigger | null>(null);
  const requesting = useRef(false);
  const prefetchedOrderId = useRef<string | null>(null);

  const request = useCallback(
    async (trigger: PaymentLinkTrigger, open = true) => {
      if (requesting.current) return;
      requesting.current = true;
      shouldOpenCheckout.current = open;
      if (open) clearHandoff();
      setReadsEnabled(false);
      try {
        await requestPaymentLink(trigger);
      } finally {
        requesting.current = false;
        setReadsEnabled(true);
      }
    },
    [clearHandoff, requestPaymentLink, setReadsEnabled],
  );

  const replace = useCallback(
    (trigger: PaymentLinkTrigger) => {
      if (!heldLink) {
        void request(trigger);
        return;
      }
      queuedTrigger.current = trigger;
      discard();
    },
    [discard, heldLink, request],
  );

  useEffect(() => {
    const trigger = queuedTrigger.current;
    if (!trigger || heldLink) return;
    queuedTrigger.current = null;
    void request(trigger);
  }, [heldLink, request]);

  useEffect(() => {
    if (
      !investmentOrderId ||
      prefetchedOrderId.current === investmentOrderId ||
      orderStatus !== 'payment_pending' ||
      phase !== 'ready' ||
      heldLink ||
      problem ||
      linkRequesting ||
      handoffAt !== null
    ) {
      return;
    }
    prefetchedOrderId.current = investmentOrderId;
    void request('entry', false);
  }, [
    handoffAt,
    investmentOrderId,
    heldLink,
    problem,
    linkRequesting,
    orderStatus,
    phase,
    request,
  ]);

  useEffect(() => {
    const target = heldLink;
    if (!shouldOpenCheckout.current || !target) return;
    shouldOpenCheckout.current = false;
    if (unchanged || target.kind === 'external') return;
    openCheckout(target);
  }, [heldLink, openCheckout, unchanged]);

  const cancelOpen = useCallback(() => {
    shouldOpenCheckout.current = false;
  }, []);

  return { request, replace, cancelOpen };
}

function OneTimePaymentFlow() {
  const investmentOrder = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const investmentOrderId = investmentOrder.investmentOrderId;
  const link = usePaymentLink(investmentOrderId);
  const bank = useMandateBank(investmentOrderId);
  const focused = useIsFocused();
  const [checkout, setCheckout] = useState<PaymentLink | null>(null);
  const [stalled, setStalled] = useState(false);
  const {
    launchedAt: handoffAt,
    launchedInBrowser: browserHandoff,
    remember: markHandoff,
    clear: forgetHandoff,
  } = usePersistedPaymentHandoff(investmentOrderId);

  const linkFresh = link.fresh;
  const placementRefused =
    link.problem === 'order_state' &&
    link.failedOrderStatus === 'consent_verified';

  const session = usePaymentSession({
    investmentOrderId,
    routeResolving: investmentOrder.resolving,
    missingOrderId: investmentOrder.missingOrderId,
    hasHeldLink: link.link !== null,
    linkFresh,
    handoffPending: handoffAt !== null,
    handoffAt,
    screenFocused: focused,
    overlayOpen: checkout !== null,
    placementRefused,
  });

  const { checkAgain, phase, reconcile, setReadsEnabled } = session;
  const terminal = isTerminalPaymentPhase(phase);
  const paymentSucceeded =
    session.paymentStatus === WealthPaymentStatus.SUCCESS;
  const orderStatus = session.orderStatus;

  const {
    open: openCheckout,
    close: closeCheckout,
    matchReturn: matchPaymentReturn,
    completionAnalytics,
    navigationCount,
  } = usePaymentCheckout({
    checkout,
    setCheckout,
    setStalled,
    issuedAt: link.issuedAt,
    paymentStatus: session.paymentStatus,
    paymentSucceeded,
    terminal,
    linkFresh,
    handoffAt,
  });

  const {
    request: requestLink,
    replace: replaceLink,
    cancelOpen: cancelCheckoutOpen,
  } = usePaymentLinkRequest({
    investmentOrderId,
    orderStatus,
    phase,
    handoffAt,
    link,
    clearHandoff: forgetHandoff,
    setReadsEnabled,
    openCheckout,
  });

  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!investmentOrderId || opened.current === investmentOrderId) return;
    opened.current = investmentOrderId;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_OPENED, {
      recovered_from_context: investmentOrder.recoveredFromContext,
    });
  }, [investmentOrder.recoveredFromContext, investmentOrderId]);

  const verdict = useRef<string | null>(null);
  useEffect(() => {
    if (!investmentOrderId) return;
    if (!terminal && phase !== 'failed') return;
    const key = `${investmentOrderId}:${phase}`;
    if (verdict.current === key) return;
    verdict.current = key;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_VERDICT, {
      phase,
      order_status: session.orderStatus || null,
      payment_status: session.paymentStatus,
    });
  }, [
    investmentOrderId,
    phase,
    session.orderStatus,
    session.paymentStatus,
    terminal,
  ]);

  /**
   * A dead order belongs to the order-failed screen, not to this one.
   *
   * `order_closed` is `order_failed` / `order_cancelled` with no payment left
   * standing: nothing to pay for, nothing to retry, and the only way forward is
   * a fresh order — which is exactly what that screen says and offers. Its two
   * sibling closed phases stay here on purpose: `paid_order_failed` has to tell
   * the user money was taken, which the failure screen does not, and
   * `closed_payment_live` is still watching a payment settle.
   *
   * Latched, because `replace` takes a frame and the phase settles again
   * underneath it.
   */
  const orderRoute = investmentOrder.route;
  const leftForFailure = useRef(false);
  useEffect(() => {
    if (leftForFailure.current || !focused || phase !== 'order_closed') return;
    leftForFailure.current = true;
    router.replace(orderRoute(AppRoute.SipOrderFailed));
  }, [focused, orderRoute, phase]);

  /**
   * Client-side twin of the backend's `WEALTH_INVESTMENT_ORDER_PLACED`.
   *
   * The backend copy reaches analytics over the Measurement Protocol with
   * no client context: no `app_theme`, no `appVersion`, no device, and only
   * a user property if this device happened to identify first. Half the
   * placed orders in the first days of `app_theme` were unattributable for
   * that reason. This event fires from the app the moment the order goes
   * live, so every base param travels with it. Once per order.
   */
  const placedLogged = useRef<string | null>(null);
  useEffect(() => {
    if (
      placedLogged.current === investmentOrderId ||
      !investmentOrderId ||
      phase !== 'paid'
    ) {
      return;
    }
    placedLogged.current = investmentOrderId;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ORDER_PLACED, {
      investment_order_id: investmentOrderId,
      order_status: session.orderStatus || null,
      payment_status: session.paymentStatus,
      systematic: session.systematic,
      frequency: session.frequency,
      amount: session.amount,
    });
  }, [
    investmentOrderId,
    phase,
    session.amount,
    session.frequency,
    session.orderStatus,
    session.paymentStatus,
    session.systematic,
  ]);

  const leftForLiveInvestment = useRef<string | null>(null);
  useEffect(() => {
    if (
      leftForLiveInvestment.current === investmentOrderId ||
      !focused ||
      !investmentOrderId ||
      phase !== 'paid'
    ) {
      return;
    }
    leftForLiveInvestment.current = investmentOrderId;
    forgetHandoff();
    router.replace(sipOrderLiveRoute(investmentOrderId));
  }, [focused, forgetHandoff, investmentOrderId, phase]);

  const linkUnchanged = link.unchanged;
  const reconciling =
    link.problem === 'in_progress' || link.problem === 'order_state';
  useEffect(() => {
    if (!reconciling) return;
    cancelCheckoutOpen();
    void reconcile();
  }, [cancelCheckoutOpen, reconciling, reconcile]);

  const recheck = useCallback(
    async (source: string) => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_RECHECK, {
        phase,
        source,
      });
      await checkAgain();
    },
    [checkAgain, phase],
  );

  const [returns, setReturns] = useState(0);
  const { onBrowserSheetResolved } = useExternalReturnRecheck({
    enabled: checkout !== null || handoffAt !== null,
    onReturn: async () => {
      await recheck('external_return');
      setReturns((count) => count + 1);
    },
  });

  useEffect(() => {
    if (returns === 0 || handoffAt === null || session.checking) {
      return;
    }
    const status = session.paymentStatus;
    if (status !== null && OUTSTANDING_PAYMENT_STATUSES.has(status)) return;
    forgetHandoff();
  }, [
    forgetHandoff,
    handoffAt,
    returns,
    session.checking,
    session.paymentStatus,
  ]);

  const [checks, setChecks] = useState(0);
  const checkStatus = useCallback(
    async (source: string) => {
      await recheck(source);
      setChecks((count) => count + 1);
    },
    [recheck],
  );

  const orderUnreadable = phase === 'unreadable';
  const backToSip = useCallback(() => {
    returnToScreen(sipLockedBackHref(investmentOrderId));
  }, [investmentOrderId]);

  const leave = useCallback(() => {
    if (!orderUnreadable && !orderStatus) {
      backToSip();
      return;
    }
    returnToScreen(
      sipSetupStepBackHref({
        step: 'payment',
        investmentOrderId,
        status: orderStatus || null,
        orderUnreadable,
      }),
    );
  }, [backToSip, investmentOrderId, orderStatus, orderUnreadable]);

  const backSwallowed =
    phase === 'paid' ||
    phase === 'paid_order_failed' ||
    phase === 'closed_payment_live' ||
    phase === 'settling' ||
    phase === 'settling_slow';

  const onBack = investmentOrder.missingOrderId
    ? undefined
    : backSwallowed
      ? null
      : leave;
  useScreenBackHandler(onBack);

  const contactSupport = useCallback(() => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_SUPPORT_OPENED, {
      phase,
    });
    openSupportWhatsApp({
      flow: FLOW,
      screen: phase === 'stuck' ? 'sip_payment_stuck' : SCREEN,
      reference: investmentOrderId,
    });
  }, [investmentOrderId, phase]);

  const handOffToBrowser = useCallback(
    async (target: PaymentLink) => {
      markHandoff(true);
      closeCheckout('browser');
      try {
        await openSystemBrowser(target.url);
      } catch (error) {
        logApiError(error, {
          api: `${PAYMENT_LINK_API}#browser`,
          flow: FLOW,
          screen: SCREEN,
          action: 'open_checkout_in_browser',
          detail: `kind=${target.kind}`,
        });
      } finally {
        onBrowserSheetResolved();
      }
    },
    [closeCheckout, markHandoff, onBrowserSheetResolved],
  );

  const payNow = useCallback(() => {
    const held = link.link;
    if (held) {
      if (held.kind === 'external') {
        void handOffToBrowser(held);
        return;
      }
      openCheckout(held);
      return;
    }
    void requestLink(link.problem ? 'retry' : 'first');
  }, [handOffToBrowser, link.link, link.problem, openCheckout, requestLink]);

  const [confirmNewLink, setConfirmNewLink] = useState(false);

  const payingElsewhere = browserHandoff && !terminal && phase !== 'failed';
  const externalLink = link.link?.kind === 'external';
  const amount = session.amount;
  const stageRoute = getSipStageModel(orderStatus, { isSip: false }).route;
  const actions = buildPaymentActions({
    phase,
    amount,
    externalLink,
    payingElsewhere,
    placementRefused,
    requesting: link.requesting,
    checking: session.checking,
    manualChecks: checks,
    linkProblem: link.problem,
    linkRetryable: link.retryable,
    linkUnchanged,
    handlers: {
      checkStatus: () => void checkStatus('cta'),
      contactSupport,
      signIn: () => useAuthRequiredStore.getState().setShowAuthDrawer(true),
      backToOrderDetails: backToSip,
      viewInvestments: () => returnToScreen(href(AppRoute.WealthSipList)),
      viewInvestment: () =>
        router.replace(sipOrderLiveRoute(investmentOrderId)),
      retryPlacement: () => void requestLink('retry'),
      replaceStaleLink: () => replaceLink('stale_link'),
      payNow,
      confirmNewLink: () => setConfirmNewLink(true),
      retryFailedPayment: () => replaceLink('after_failure'),
      continueSetup: stageRoute
        ? () => router.replace(investmentOrder.route(stageRoute))
        : null,
      chooseBank: () =>
        router.replace(investmentOrder.route(AppRoute.SipBankAccountSelect)),
      startNewInvestment: startNewSip,
    },
  });

  const errorLine = reconciling
    ? session.errorLine
    : (link.message ?? session.errorLine);
  const payableNow =
    phase === 'ready' || phase === 'stale_link' || phase === 'collect_pending';

  let noticeLine = session.noticeLine;
  if (phase === 'ready' && link.link) {
    noticeLine = paymentLinkValidityLine(link.remainingMs) ?? noticeLine;
  }
  if (externalLink && phase === 'ready') noticeLine = OPENS_OUTSIDE_APP_LINE;
  if (payingElsewhere && payableNow) noticeLine = PAYING_IN_BROWSER_LINE;
  if (linkUnchanged) noticeLine = PAYMENT_LINK_UNCHANGED_LINE;
  if (reconciling) noticeLine = link.message;

  if (investmentOrder.missingOrderId) {
    return <SipOrderMissingState isSip={false} />;
  }

  // One frame from being replaced by the order-failed screen: it waits under
  // the skeleton rather than naming a verdict another screen is about to give.
  const handingOff = phase === 'order_closed';
  const copy =
    phase === 'loading' || handingOff ? undefined : PAYMENT_COPY[phase];
  const failedInCheckout = session.paymentStatus === WealthPaymentStatus.FAILED;

  return (
    <View className="flex-1">
      <PaymentStateScreen
        actions={actions}
        amount={amount}
        bank={bank}
        busy={session.checking || link.requesting}
        copy={copy}
        errorLine={errorLine}
        loading={phase === 'loading' || handingOff}
        noticeLine={noticeLine}
        orderId={investmentOrderId}
        faqPage={
          phase === 'stuck' ? FAQPage.SIP_PAYMENT_STUCK : FAQPage.SIP_PAYMENT
        }
        onBack={backSwallowed ? undefined : leave}
      />

      {checkout ? (
        <PaymentCheckoutOverlay
          checkout={checkout}
          failed={failedInCheckout}
          stalled={stalled}
          getCompletionParams={matchPaymentReturn}
          onComplete={(params) => {
            const completion = completionAnalytics();
            logEvent(
              ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_CALLBACK_INTERCEPTED,
              {
                source: completion.source,
                navigations: completion.navigations,
                has_status: Boolean(params.status),
                matched_order: params.investmentOrderId === investmentOrderId,
              },
            );
            link.discard();
            closeCheckout('callback');
            void recheck('callback');
          }}
          onContinueInBrowser={() => handOffToBrowser(checkout)}
          onDismiss={() => closeCheckout('user')}
          onExternalAppOpened={() => {
            markHandoff(false);
            setStalled(false);
          }}
          onFatalError={(error) => {
            logApiError(error, {
              api: `${PAYMENT_LINK_API}#checkout`,
              flow: FLOW,
              screen: SCREEN,
              action: 'render_checkout',
              detail: `phase=${phase} navigations=${navigationCount()}`,
            });
            closeCheckout('fatal');
            void recheck('fatal');
          }}
          onCloseFailedAttempt={() => closeCheckout('notice')}
          onReplaceStaleLink={() => {
            closeCheckout('notice');
            replaceLink('stale_link');
          }}
        />
      ) : null}
      <NewPaymentConfirmationDialog
        open={confirmNewLink}
        onClose={() => setConfirmNewLink(false)}
        onConfirm={() => {
          setConfirmNewLink(false);
          replaceLink('collect_pending');
        }}
      />
    </View>
  );
}

export default function OneTimePaymentScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen={SCREEN}>
      <OneTimePaymentFlow />
    </ErrorBoundary>
  );
}
