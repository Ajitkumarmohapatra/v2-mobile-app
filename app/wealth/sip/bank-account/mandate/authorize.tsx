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
  sipOrderScopedRoute,
} from '@/lib/wealth/sip-navigation';
import { useCallback, useEffect, useRef } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState } from 'react-native';

const FLOW = 'wealth_mandate';
const PAGE_NAME = 'Set autopay';

function MandateAuthorize() {
  const sipOrder = useSipInvestmentOrderRoute();
  const investmentOrderId = sipOrder.investmentOrderId;
  const link = useMandateLink(investmentOrderId, { consumeOnRead: true });

  const bank = useMandateBank(investmentOrderId);

  const closed = useRef(false);
  const returnCheckInFlight = useRef(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const { refetch: refetchMandateStatus } = useMandateStatusQuery(
    investmentOrderId,
    { enabled: false, retry: false },
  );

  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    returnToScreen(
      investmentOrderId
        ? sipOrderScopedRoute(AppRoute.SipBankAccountMandate, investmentOrderId)
        : href(AppRoute.Home),
    );
  }, [investmentOrderId]);

  useScreenBackHandler(close);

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
