import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { InAppWebView } from '@/components/app/_shared';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMandateBank,
  useMandateLink,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { AppRoute, href } from '@/lib/routes';
import { MANDATE_LINK_STATE_COPY } from '@/lib/wealth/mandate-copy';
import { isMandateTerminal } from '@/lib/wealth/mandate-status';
import {
  returnToScreen,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { useCallback, useEffect, useRef } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState } from 'react-native';

const FLOW = 'wealth_mandate';
const PAGE_NAME = 'Set autopay';

/**
 * Screen 2 of 5 — **AutoPay in-app view**.
 *
 * The screen that opens the bank's authorisation page, and the only owner of the
 * link. It asks for one itself rather than reading a link some other screen
 * stored: the previous shape kept the URL in a persisted store, which meant a
 * poll, a focus effect or an unmount cleanup could clear it in the window
 * between "link received" and "page rendered" — and the screen then reported
 * "Link unavailable" for a link the backend had generated and delivered.
 *
 * There is no dead end here any more. A link that cannot be fetched is a retry;
 * a link we will not embed is opened in the system browser; only a response that
 * genuinely carried nothing openable says so, and even then with a way forward.
 *
 * This screen decides nothing about the outcome — closing the bank page proves
 * nothing. The init screen's status poll owns that.
 */
function MandateAuthorize() {
  // No setup-context fallback: asking for a link is asking for a mandate, and
  // that request may only be made against an order the caller named. Both
  // callers navigate here with the id.
  const sipOrder = useSipInvestmentOrderRoute();
  const investmentOrderId = sipOrder.investmentOrderId;
  const link = useMandateLink(investmentOrderId, { consumeOnRead: true });
  // Display only — the account this authorisation must be approved from.
  const bank = useMandateBank(investmentOrderId);

  const closed = useRef(false);
  const returnCheckInFlight = useRef(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const { refetch: refetchMandateStatus } = useMandateStatusQuery(
    investmentOrderId,
    { enabled: false, retry: false },
  );

  /**
   * Hand control back to the screen that owns the outcome.
   *
   * Never a pop: this page is pushed from more than one place, and popping lands
   * wherever it happened to be opened from.
   */
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    returnToScreen(
      investmentOrderId
        ? sipInvestmentOrderRoute(
            AppRoute.SipBankAccountMandate,
            investmentOrderId,
          )
        : href(AppRoute.Home),
    );
  }, [investmentOrderId]);

  // Leaving the bank's page is a decision, not a dismissal.
  useScreenBackHandler(close);

  /**
   * Coming back from a UPI app proves only that BlinkMoney regained foreground.
   * The backend status alone decides whether this page may close.
   */
  const checkStatusAfterExternalReturn = useCallback(async () => {
    if (closed.current || returnCheckInFlight.current || !investmentOrderId) {
      return;
    }
    returnCheckInFlight.current = true;
    try {
      const result = await refetchMandateStatus();
      if (!result.isSuccess) return;
      if (isMandateTerminal(result.data?.status)) close();
    } finally {
      returnCheckInFlight.current = false;
    }
  }, [close, investmentOrderId, refetchMandateStatus]);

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

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  if (link.loading || (!link.link && !link.problem)) {
    return (
      <MandateStateScreen
        loading
        copy={MANDATE_LINK_STATE_COPY.opening}
        faqPage={FAQPage.MANDATE_AUTHORIZE}
        onBack={close}
      />
    );
  }

  if (!link.link) {
    return (
      /*
        Only a problem another request could fix gets a retry. A 409 or a 404
        is about the mandate's state or the order's, so the honest way forward
        is the screen that re-reads them — a retry there would only reproduce
        the same answer.
      */
      <MandateStateScreen
        actions={
          link.retryable
            ? [
                { label: 'Get a new link', onPress: () => void link.retry() },
                {
                  label: 'Back to AutoPay',
                  variant: 'secondary',
                  onPress: close,
                },
              ]
            : [{ label: 'Back to AutoPay', onPress: close }]
        }
        bank={bank}
        copy={MANDATE_LINK_STATE_COPY.unavailable}
        errorLine={link.message}
        faqPage={FAQPage.MANDATE_AUTHORIZE}
        onBack={close}
      />
    );
  }

  /**
   * A link we will not embed — the WebView is https-only by policy, and
   * `classifyInAppNavigation` enforces it. The OS can still open it, so the
   * user's way forward is a hand-off rather than an error.
   */
  if (link.link.kind === 'external') {
    return (
      <MandateStateScreen
        actions={[
          {
            label: 'Open bank page',
            onPress: () => {
              const target = link.link;
              if (target) void openSystemBrowser(target.url);
            },
          },
          { label: 'Back to AutoPay', variant: 'secondary', onPress: close },
        ]}
        bank={bank}
        copy={MANDATE_LINK_STATE_COPY.external}
        faqPage={FAQPage.MANDATE_AUTHORIZE}
        onBack={close}
      />
    );
  }

  return (
    <InAppWebView
      preferInlineFrame
      returnParamKeys={['success', 'ref', 'mandateId', 'status', 'message']}
      returnScheme="blinkmoney"
      title={PAGE_NAME}
      url={link.link.url}
      onComplete={close}
      onContinueInBrowser={async () => {
        const target = link.link;
        if (target) await openSystemBrowser(target.url);
      }}
      onDismiss={close}
    />
  );
}

export default function MandateAuthorizeScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_authorize">
      <MandateAuthorize />
    </ErrorBoundary>
  );
}
