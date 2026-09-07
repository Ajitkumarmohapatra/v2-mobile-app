import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { IconButton, InAppWebView } from '@/components/app/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import {
  AutoPaySummary,
  autopayContribution,
} from '@/components/app/wealth/sip/bank-account/mandate/autopay-summary';
import { MandateReminder } from '@/components/app/wealth/sip/bank-account/mandate/mandate-reminder';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader, PageHeading } from '@/components/ui-v2/page';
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
import { isTerminalSipStatus } from '@/lib/wealth/sip-order-status';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState, Text } from 'react-native';

const FLOW = 'wealth_mandate';
const PAGE_NAME = 'Setup AutoPay';

function MandateAuthorize() {
  const sipOrder = useSipInvestmentOrderRoute();
  const investmentOrderId = sipOrder.investmentOrderId;
  const [confirmed, setConfirmed] = useState(false);
  const bank = useMandateBank(investmentOrderId);
  const canAuthorize = Boolean(
    bank?.verified &&
    sipOrder.order?.systematic === true &&
    !isTerminalSipStatus(sipOrder.order?.status),
  );
  const link = useMandateLink(investmentOrderId, {
    consumeOnRead: true,
    enabled: confirmed && canAuthorize,
  });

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

  if (!confirmed || !canAuthorize) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          pageName="Setup AutoPay"
          faqPage={FAQPage.MANDATE_AUTHORIZE}
          leftContent={<IconButton variant="back" onPress={close} />}
        />
        <PageHeading leadingText="Set up" highlightedText="UPI AutoPay" />
        <Text className="font-mulish text-mobile-body-text text-text-primary">
          Use your linked bank account.
        </Text>
        {bank ? <BankAccountCard account={bank} selected /> : null}
        <AutoPaySummary contribution={autopayContribution(sipOrder.order)} />
        {canAuthorize && bank ? (
          <MandateReminder
            bank={bank}
            onCancel={close}
            onContinue={() => setConfirmed(true)}
          />
        ) : (
          <>
            <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
              We need your verified bank account before opening AutoPay.
            </Text>
            <Button widthStyle="fill" onPress={close}>
              Back to bank accounts
            </Button>
          </>
        )}
      </Page>
    );
  }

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
