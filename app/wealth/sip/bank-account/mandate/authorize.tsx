import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  IconButton,
  InAppWebView,
} from '@/components/app/_shared';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useMandateLink } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { AppRoute, href } from '@/lib/routes';
import { isMandateTerminal } from '@/lib/wealth/mandate-status';
import {
  returnToScreen,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { Link2Off, RefreshCw } from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import type { AppStateStatus } from 'react-native';
import { ActivityIndicator, AppState, View } from 'react-native';

const FLOW = 'wealth_mandate';
const PAGE_NAME = 'E-Mandate';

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

  const header = (
    <PageHeader
      pageName={PAGE_NAME}
      leftContent={<IconButton variant="back" onPress={close} />}
    />
  );

  if (link.loading || (!link.link && !link.problem)) {
    return (
      <Page scrollable={false}>
        {header}
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
        </View>
      </Page>
    );
  }

  if (!link.link) {
    return (
      <Page scrollable={false}>
        {header}
        <View className="flex-1 justify-center">
          <FeedbackState
            description={link.message}
            icon={Link2Off}
            title="Couldn't open your bank's page"
            tone="warning"
          />
        </View>
        {/*
          Only a problem another request could fix gets a retry. A 409 or a 404
          is about the mandate's state or the order's, so the honest way forward
          is the screen that re-reads them — a retry there would only reproduce
          the same answer.
        */}
        <PageFooter>
          <View className="w-full gap-2">
            {link.retryable ? (
              <>
                <Button
                  icon={RefreshCw}
                  iconPosition="left"
                  size="lg"
                  widthStyle="fill"
                  onPress={() => void link.retry()}
                >
                  Get a new link
                </Button>
                <Button variant="link" onPress={close}>
                  Back to AutoPay
                </Button>
              </>
            ) : (
              <Button size="lg" widthStyle="fill" onPress={close}>
                Back to AutoPay
              </Button>
            )}
          </View>
        </PageFooter>
      </Page>
    );
  }

  /**
   * A link we will not embed — the WebView is https-only by policy, and
   * `classifyInAppNavigation` enforces it. The OS can still open it, so the
   * user's way forward is a hand-off rather than an error.
   */
  if (link.link.kind === 'external') {
    return (
      <Page scrollable={false}>
        {header}
        <View className="flex-1 justify-center">
          <FeedbackState
            description="Your bank's authorisation page opens outside the app. Come back here once you're done — we'll confirm it with your bank."
            title="Continue in your browser"
            tone="info"
          />
        </View>
        <PageFooter>
          <View className="w-full gap-2">
            <Button
              size="lg"
              widthStyle="fill"
              onPress={() => {
                const target = link.link;
                if (target) void openSystemBrowser(target.url);
              }}
            >
              Open bank page
            </Button>
            <Button variant="link" onPress={close}>
              Back to AutoPay
            </Button>
          </View>
        </PageFooter>
      </Page>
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
