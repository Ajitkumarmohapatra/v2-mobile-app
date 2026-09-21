import {
  FeedbackState,
  IconButton,
  type FeedbackStateProps,
} from '@/components/app/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { BankPicker } from '@/components/app/wealth/sip/bank-account/accounts/bank-picker';
import {
  BankFailureReasons,
  BankNote,
  BankProgress,
  BankVerdictBadge,
} from '@/components/app/wealth/sip/bank-account/bank-progress';
import {
  AutoPaySummary,
  autopayContribution,
} from '@/components/app/wealth/sip/bank-account/mandate/autopay-summary';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBackHandler, useSubmitGuard } from '@/hooks/shared';
import { useBankAccounts } from '@/hooks/wealth/sip/bank-account/accounts';
import {
  useMandateBank,
  useMandateSession,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { errorCopy, isInfraError } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { AppRoute, routeWithSearchParams } from '@/lib/routes';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { MANDATE_COPY, MANDATE_LINK_COPY } from '@/lib/wealth/mandate-copy';
import {
  isSipBankSelectionOrderFailure,
  resolvePostBankSelectionRoute,
  resolveSipBankSelectionCtaLabel,
  resolveSipBankSelectionCtaState,
} from '@/lib/wealth/sip-bank-selection-cta';
import {
  isBankSelectionBlocked,
  resolveBankSelectState,
  resolveLockedBankMissing,
  type BankSelectState,
} from '@/lib/wealth/sip-bank-selection-state';
import { returnToScreen, startNewSip } from '@/lib/wealth/sip-navigation';
import { isTerminalSipStatus } from '@/lib/wealth/sip-order-status';
import {
  BANK_ADD_ENTRY_PARAM,
  resolveSipSetupBackHref,
  sipSetupBackLabel,
} from '@/lib/wealth/sip-setup-back';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { Landmark, TriangleAlert, WifiOff } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_bank_setup';

const BANK_SELECTION_FEEDBACK: Record<
  Exclude<BankSelectState, 'loading' | 'accounts'>,
  Pick<FeedbackStateProps, 'title' | 'description' | 'icon' | 'tone'>
> = {
  order_unreadable: {
    icon: WifiOff,
    tone: 'warning',
    title: "Couldn't load this SIP",
    description:
      'We need the current investment order before a bank can be linked.',
  },
  order_closed: {
    icon: TriangleAlert,
    tone: 'error',
    title: 'This SIP is no longer available',
    description:
      'This investment order was cancelled, so it can no longer be continued. Start a new SIP to invest.',
  },
  mandate_bank_missing: {
    icon: Landmark,
    tone: 'warning',
    title: 'Linked bank unavailable',
    description:
      'AutoPay is tied to a bank account that is not available in the current account list.',
  },
  accounts_unreadable: {
    icon: WifiOff,
    tone: 'warning',
    title: "Couldn't load your bank accounts",
    description: 'Check your connection and try again.',
  },
  no_accounts: {
    icon: Landmark,
    tone: 'neutral',
    title: 'No linked bank account',
    description:
      'Fetch it securely with a ₹1 UPI check, or enter the details manually.',
  },
};

interface RecoveryAction {
  label: string;
  onPress: () => void;
  loading?: boolean;
  linkLabel?: string;
  onLink?: () => void;
}

function BankAccountSelectionFlow() {
  const { verifyBankAccountId, selectedBankAccountId } = useLocalSearchParams<{
    verifyBankAccountId?: string;
    selectedBankAccountId?: string;
  }>();
  const manualVerificationId = Array.isArray(verifyBankAccountId)
    ? verifyBankAccountId[0]
    : verifyBankAccountId;
  const preferredBankAccountId =
    manualVerificationId ??
    (Array.isArray(selectedBankAccountId)
      ? selectedBankAccountId[0]
      : selectedBankAccountId);
  const investmentOrder = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const screenFocused = useIsFocused();
  const orderRequired = Boolean(investmentOrder.investmentOrderId);
  const orderLoading =
    orderRequired &&
    (investmentOrder.orderQuery.isLoading ||
      (investmentOrder.orderQuery.isFetching && !investmentOrder.order));
  const orderFailed = isSipBankSelectionOrderFailure({
    orderRequired,
    orderError: investmentOrder.orderQuery.isError,
    orderLoaded: Boolean(investmentOrder.order),
  });
  const orderError = investmentOrder.orderQuery.error;
  const postBankSelectionRoute = resolvePostBankSelectionRoute(
    investmentOrder.order?.systematic,
  );
  const mandateRequired =
    postBankSelectionRoute === AppRoute.SipBankAccountMandate;

  useEffect(() => {
    if (!orderFailed || !orderError) return;
    logApiError(orderError, {
      api: 'wealth/investment-order/:id',
      flow: FLOW,
      screen: 'bank_accounts',
      action: 'order_unreadable_shown',
      safePayload: { blocked_before_bank_selection: true },
    });
  }, [orderError, orderFailed]);

  const session = useMandateSession(
    mandateRequired ? investmentOrder.investmentOrderId : '',
  );
  const bank = useMandateBank(investmentOrder.investmentOrderId);
  const mandateLookup = session.mandate.lookup;
  const mandateLocked =
    mandateLookup === 'locked' || mandateLookup === 'approved';
  const orderTerminal = isTerminalSipStatus(investmentOrder.order?.status);
  const mandateDeclined = mandateLookup === 'failed';
  const mandateUnreadable = mandateLookup === 'error';

  const flow = useBankAccounts({
    investmentOrderId: investmentOrder.investmentOrderId,
    order: investmentOrder.order,
    orderLoading,
    orderError: investmentOrder.orderQuery.isError,
    retryOrder: investmentOrder.orderQuery.refetch,
    mandateLocked,
    preferredBankAccountId,
    screenFocused,
  });
  const accountsLoaded = !flow.loading && !flow.error;
  const lockedBankMissing = resolveLockedBankMissing({
    mandateApproved: mandateLocked,
    orderLoaded: Boolean(investmentOrder.order),
    accountsLoaded,
    lockedBankId: flow.lockedBankId,
    accountIds: flow.accounts.map((account) => account.id),
  });
  const selectionBlocked = isBankSelectionBlocked({
    orderTerminal,
    lockedBankMissing,
  });
  const screenLoading =
    flow.loading ||
    orderLoading ||
    (mandateRequired && session.phase === 'loading');
  const verificationPending =
    Boolean(flow.selectedId) &&
    !flow.isVerified &&
    !flow.verificationFailed &&
    !flow.verificationStalled &&
    !flow.verificationUnreadable &&
    !flow.verificationUnavailable;

  const destinationUnresolvable = !postBankSelectionRoute;

  const ctaState = resolveSipBankSelectionCtaState({
    selectedId: flow.selectedId,
    selectedVerified: flow.isVerified,
    orderRequired,
    initialOrderLoading: orderLoading,
    orderLoaded: Boolean(investmentOrder.order),
    selectionBlocked: selectionBlocked || mandateUnreadable,
    upsertPending: flow.selectionSubmitting,
    verificationPending,
    screenLoading,
    destinationUnresolvable,
  });

  const proceed = useSubmitGuard(
    useCallback(async () => {
      if (
        !flow.isVerified ||
        selectionBlocked ||
        destinationUnresolvable ||
        mandateUnreadable
      )
        return;
      if (!(await flow.selectForOrder())) return;
      if (!postBankSelectionRoute) return;
      if (mandateRequired) {
        session.beginAttempt();
        router.navigate(
          investmentOrder.route(AppRoute.SipBankAccountMandateAuthorize),
        );
        return;
      }
      router.replace(investmentOrder.route(postBankSelectionRoute));
    }, [
      destinationUnresolvable,
      mandateRequired,
      mandateUnreadable,
      session,
      flow,
      postBankSelectionRoute,
      selectionBlocked,
      investmentOrder,
    ]),
  );

  const editSelectedAccount = useCallback(() => {
    if (!flow.selectedId) return;
    router.push(
      routeWithSearchParams(
        investmentOrder.route(AppRoute.WealthBankAccountAdd),
        {
          bankAccountId: flow.selectedId,
          [BANK_ADD_ENTRY_PARAM]: 'select',
        },
      ),
    );
  }, [flow.selectedId, investmentOrder]);

  const showRecovery =
    !flow.loading &&
    !flow.empty &&
    !flow.error &&
    (flow.verificationFailed ||
      flow.verificationStalled ||
      flow.verificationUnreadable ||
      flow.verificationUnavailable);

  const backRoute = resolveSipSetupBackHref({
    investmentOrderId: investmentOrder.investmentOrderId,
    status: investmentOrder.order?.status,
    orderUnreadable: orderFailed,
    setupJourney: investmentOrder.setupJourney,
  });

  const goBackToOrder = useCallback(() => {
    returnToScreen(backRoute);
  }, [backRoute]);

  useScreenBackHandler(goBackToOrder);

  const addBankRoute = routeWithSearchParams(
    investmentOrder.route(AppRoute.WealthBankAccountAdd),
    { [BANK_ADD_ENTRY_PARAM]: 'select' },
  );

  const openAddBank = useCallback(() => {
    router.push(addBankRoute);
  }, [addBankRoute]);
  const addBankLabel =
    flow.selectedFailureCode === 'NAME_MATCH_FAILED'
      ? 'Add a bank account in your name'
      : 'Add a different bank account';
  const canRecheckVerification =
    !flow.verificationFailed || flow.verificationRecovery === 'edit_or_add';

  const offerAddBank = flow.verificationFailed && !flow.verdictDetailPending;

  const mandateDeclinedNotice =
    mandateDeclined && !orderTerminal
      ? 'Your bank did not approve AutoPay. Continue with this account, or pick another, to try AutoPay again.'
      : undefined;
  const mandateUnreadableNotice = mandateUnreadable
    ? "We couldn't confirm this SIP's AutoPay status. Check status before continuing."
    : undefined;
  const destinationUnresolvableNotice = destinationUnresolvable
    ? "We couldn't work out the next step for this account. Please reopen this screen from your SIP or from Home."
    : undefined;
  const verificationNotice = flow.verificationFailed
    ? undefined
    : flow.verificationMessage;
  const footerMessage =
    verificationNotice ??
    flow.actionError ??
    destinationUnresolvableNotice ??
    mandateDeclinedNotice ??
    mandateUnreadableNotice;
  const noAccounts = flow.accounts.length === 0;
  const leaveLabel = sipSetupBackLabel(
    investmentOrder.investmentOrderId,
    orderFailed,
  );

  const screenState = resolveBankSelectState({
    screenLoading,
    orderUnreadable: orderFailed,
    orderTerminal,
    lockedBankMissing,
    accountsUnreadable: Boolean(flow.error),
    listEmpty: flow.empty,
  });

  const orderUnreadableFeedback = {
    ...BANK_SELECTION_FEEDBACK.order_unreadable,
    icon: isInfraError(orderError) ? WifiOff : TriangleAlert,
    description: `We need the current investment order before a bank can be linked. ${errorCopy(
      orderError,
      { fallback: 'Please try again in a moment.' },
    )}`,
  };

  const recoveryActions: Partial<Record<BankSelectState, RecoveryAction>> = {
    order_unreadable: {
      label: 'Retry',
      loading: investmentOrder.orderQuery.isFetching,
      onPress: () => void investmentOrder.orderQuery.refetch(),
      linkLabel: leaveLabel,
      onLink: goBackToOrder,
    },
    order_closed: {
      label: 'Start a new SIP',
      onPress: startNewSip,
      linkLabel: leaveLabel,
      onLink: goBackToOrder,
    },
    mandate_bank_missing: {
      label: 'Retry',
      loading: flow.fetching,
      onPress: () => void flow.retry(),
      linkLabel: leaveLabel,
      onLink: goBackToOrder,
    },
    accounts_unreadable: {
      label: 'Retry',
      loading: flow.fetching,
      onPress: () => void flow.retry(),
    },
    no_accounts: { label: 'Add bank account', onPress: openAddBank },
  };
  const recovery = recoveryActions[screenState];

  const ctaLabel = resolveSipBankSelectionCtaLabel({
    submitting: ctaState.submitting,
    loading: screenState === 'loading',
    orderFailed,
    hasAccounts: !noAccounts,
    selectedId: flow.selectedId,
    verified: flow.isVerified,
    failed: flow.verificationFailed,
    unreadable: flow.verificationUnreadable,
    unavailable: flow.verificationUnavailable,
    stalled: flow.verificationStalled,
  });

  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string>();
  const wasPending = useRef(false);
  const navigated = useRef(false);
  useEffect(() => {
    if (session.phase === 'pending') wasPending.current = true;
    if (!screenFocused || navigated.current || !mandateRequired) return;
    const destination =
      session.phase === 'approved'
        ? AppRoute.SipBankAccountMandateSuccess
        : session.phase === 'failed' && wasPending.current
          ? AppRoute.SipBankAccountMandateFailed
          : null;
    if (!destination) return;
    navigated.current = true;
    router.replace(investmentOrder.route(destination));
  }, [investmentOrder, mandateRequired, screenFocused, session.phase]);
  const checkStatus = async () => {
    if (checking) return;
    setChecking(true);
    setCheckMessage(undefined);
    try {
      await session.recheck();
      setCheckMessage(
        'Status checked. We’ll update this screen when your bank confirms AutoPay.',
      );
    } finally {
      setChecking(false);
    }
  };
  const contribution = autopayContribution(investmentOrder.order);
  const waitingForMandate =
    mandateRequired &&
    (session.phase === 'pending' || session.phase === 'stalled') &&
    (session.mandate.status === 'CREATED' ||
      session.mandate.status === 'SUBMITTED') &&
    Boolean(investmentOrder.order?.bankId);
  if (waitingForMandate) {
    return (
      <MandateStateScreen
        bank={bank}
        copy={MANDATE_COPY.pending}
        phase="pending"
        contribution={contribution}
        onBack={goBackToOrder}
        faqPage={FAQPage.MANDATE_INIT}
        errorLine={
          session.mandate.unreadable
            ? MANDATE_LINK_COPY.statusUnreadable
            : undefined
        }
        noticeLine={checkMessage}
        actions={[
          {
            label: 'Check status',
            loading: checking,
            onPress: () => void checkStatus(),
          },
          {
            label: 'Retry UPI AutoPay with ₹1',
            variant: 'secondary',
            onPress: () => {
              session.beginAttempt();
              router.navigate(
                investmentOrder.route(AppRoute.SipBankAccountMandateAuthorize),
              );
            },
          },
        ]}
      />
    );
  }

  const manualAccount =
    manualVerificationId && flow.selectedId === manualVerificationId
      ? flow.selected
      : undefined;
  if (manualAccount && screenState === 'accounts') {
    const verdict = flow.isVerified
      ? 'success'
      : flow.verificationFailed
        ? 'failed'
        : 'pending';
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.BANK_ACCOUNT_ADD}
          pageName="Add bank account"
          leftContent={<IconButton variant="back" onPress={goBackToOrder} />}
        />
        {verdict === 'failed' ? <BankVerdictBadge failed /> : null}
        <PageHeading
          icon={
            verdict === 'success' ? (
              <BankVerdictBadge variant="inline" />
            ) : undefined
          }
          leadingText={verdict === 'pending' ? 'Checking your' : 'Bank account'}
          highlightedText={
            verdict === 'success'
              ? 'verified'
              : verdict === 'failed'
                ? 'not verified'
                : 'bank'
          }
          className={verdict === 'failed' ? 'text-center' : undefined}
          highlightedTextClassName={
            verdict === 'failed' ? 'text-semantic-error' : undefined
          }
        />
        {verdict === 'pending' ? (
          <Text className="font-mulish text-mobile-secondary-text text-text-primary">
            Mandated by SEBI to re-confirm details of the account holder
          </Text>
        ) : null}
        {verdict === 'success' ? (
          <BankAccountCard
            account={{
              id: manualAccount.id,
              holderName: manualAccount.accountHolderName,
              bankName: manualAccount.bankName,
              bankAcc: manualAccount.accountNumber,
              logo: getBankLogoSource(
                manualAccount.ifscCode,
                manualAccount.bankName,
              ),
              verified: true,
            }}
          />
        ) : null}
        <BankProgress
          mode="manual"
          verdict={verdict}
          autopay={mandateRequired}
          failure={
            verdict === 'failed' && flow.verificationMessage
              ? {
                  message: flow.verificationMessage,
                  nameOnPan: manualAccount.verification?.nameOnPan,
                  nameAtBank: manualAccount.verification?.nameAtBank,
                  reasons: manualAccount.verification?.reasons,
                }
              : undefined
          }
        />
        {verdict === 'pending' && !verificationNotice ? (
          <BankNote info>
            This usually takes 10-15 seconds, keep this screen open while we
            confirm with your bank
          </BankNote>
        ) : null}
        {verificationNotice ? (
          <BankNote tone="error">{verificationNotice}</BankNote>
        ) : null}
        {flow.actionError ? (
          <BankNote tone="error">{flow.actionError}</BankNote>
        ) : null}
        <PageFooter>
          {verdict === 'failed' && !canRecheckVerification ? (
            <Button size="lg" widthStyle="fill" onPress={openAddBank}>
              {addBankLabel}
            </Button>
          ) : (
            <Button
              size="lg"
              widthStyle="fill"
              status={
                flow.verificationActionLoading || flow.selectionSubmitting
                  ? 'loading'
                  : 'default'
              }
              onPress={() => {
                if (verdict === 'success') {
                  router.replace(
                    routeWithSearchParams(
                      investmentOrder.route(AppRoute.SipBankAccountSelect),
                      { selectedBankAccountId: manualAccount.id },
                    ),
                  );
                } else {
                  void flow.recheckVerification();
                }
              }}
            >
              {verdict === 'success'
                ? mandateRequired
                  ? 'Setup UPI AutoPay'
                  : 'Continue'
                : verdict === 'failed'
                  ? 'Check again'
                  : 'Check status'}
            </Button>
          )}
          {verdict === 'failed' && flow.canEditSelected ? (
            <Button
              variant="link"
              widthStyle="fill"
              onPress={editSelectedAccount}
            >
              Edit bank details
            </Button>
          ) : null}
          {verdict === 'failed' && canRecheckVerification && offerAddBank ? (
            <Button variant="link" widthStyle="fill" onPress={openAddBank}>
              {addBankLabel}
            </Button>
          ) : null}
        </PageFooter>
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.BANK_ACCOUNT_SELECT}
        pageName={mandateRequired ? 'Setup AutoPay' : 'Select bank account'}
        leftContent={<IconButton variant="back" onPress={goBackToOrder} />}
      />

      <View className="gap-3">
        <PageHeading
          highlightedText={mandateRequired ? 'UPI AutoPay' : 'bank account'}
          leadingText={mandateRequired ? 'Set up' : 'Select'}
        />
        {mandateRequired ? (
          <Text className="font-mulish text-mobile-body-text text-text-primary">
            Use your linked bank account.
          </Text>
        ) : null}
      </View>
      {screenState === 'loading' ? (
        <View className="gap-2">
          <CardSkeleton height={7} />
          <CardSkeleton height={7} />
        </View>
      ) : screenState !== 'accounts' ? (
        <View className="flex-1 justify-center">
          <FeedbackState
            {...(screenState === 'order_unreadable'
              ? orderUnreadableFeedback
              : BANK_SELECTION_FEEDBACK[screenState])}
          />
        </View>
      ) : (
        <View className="gap-4">
          <View className="gap-0">
            <View className="flex-row items-center justify-between gap-0">
              <Text className="min-w-0 shrink font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
                Select bank account
              </Text>
              {!selectionBlocked ? (
                <BankPicker
                  accounts={flow.accounts.map((account) => ({
                    id: account.id,
                    holderName: account.accountHolderName,
                    bankName: account.bankName,
                    bankAcc: account.accountNumber,
                    logo: getBankLogoSource(account.ifscCode, account.bankName),
                    verified: Boolean(account.isVerified),
                    verificationState: flow.stateByAccountId[account.id],
                  }))}
                  selectedId={flow.selectedId}
                  lockedBankId={flow.lockedBankId}
                  onSelect={flow.setSelectedId}
                  onAdd={openAddBank}
                />
              ) : null}
            </View>
            {flow.selected ? (
              <BankAccountCard
                account={{
                  id: flow.selected.id,
                  holderName: flow.selected.accountHolderName,
                  bankName: flow.selected.bankName,
                  bankAcc: flow.selected.accountNumber,
                  logo: getBankLogoSource(
                    flow.selected.ifscCode,
                    flow.selected.bankName,
                  ),
                  verified: flow.isVerified,
                  verificationState: flow.selectedState,
                }}
                selected
              />
            ) : null}
            {flow.verificationFailed && flow.verificationMessage ? (
              <View className="gap-2 pt-3">
                <BankNote tone="error">{flow.verificationMessage}</BankNote>
                {flow.selected?.verification?.reasons?.length ? (
                  <BankFailureReasons
                    reasons={flow.selected.verification.reasons}
                    className="px-3"
                  />
                ) : null}
              </View>
            ) : null}
          </View>
          {mandateRequired ? (
            <>
              <BankNote info>
                This bank will be used to setup UPI AutoPay for your SIP
                investments.
              </BankNote>
              <AutoPaySummary contribution={contribution} />
            </>
          ) : null}
          {showRecovery ? (
            <>
              {canRecheckVerification ? (
                <Button
                  variant="link"
                  textClassName="text-center"
                  widthStyle="fill"
                  status={
                    flow.verificationActionLoading ? 'loading' : 'default'
                  }
                  onPress={() => void flow.recheckVerification()}
                >
                  Check verification again
                </Button>
              ) : null}
              {flow.canEditSelected ? (
                <Button
                  variant="link"
                  textClassName="text-center"
                  widthStyle="fill"
                  onPress={editSelectedAccount}
                >
                  Edit bank details
                </Button>
              ) : null}
              {offerAddBank && !selectionBlocked ? (
                <Button
                  variant="link"
                  textClassName="text-center"
                  widthStyle="fill"
                  onPress={openAddBank}
                >
                  {addBankLabel}
                </Button>
              ) : null}
            </>
          ) : null}
        </View>
      )}
      <PageFooter>
        <View className="w-full gap-2">
          {footerMessage ? (
            <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {footerMessage}
            </Text>
          ) : null}
          {mandateUnreadable ? (
            <Button
              variant="link"
              widthStyle="fill"
              status={checking ? 'loading' : 'default'}
              onPress={() => void checkStatus()}
            >
              Check status
            </Button>
          ) : null}
          {recovery ? (
            <>
              <Button
                size="lg"
                widthStyle="fill"
                textClassName="text-center"
                status={recovery.loading ? 'loading' : 'default'}
                onPress={recovery.onPress}
              >
                {recovery.label}
              </Button>
              {recovery.linkLabel && recovery.onLink ? (
                <Button
                  variant="link"
                  textClassName="text-center"
                  onPress={recovery.onLink}
                >
                  {recovery.linkLabel}
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              size="lg"
              widthStyle="fill"
              status={
                ctaState.busy
                  ? 'loading'
                  : ctaState.disabled
                    ? 'disabled'
                    : 'default'
              }
              onPress={() => void proceed()}
            >
              {mandateRequired && !ctaState.disabled
                ? 'Setup UPI AutoPay with ₹1'
                : ctaLabel}
            </Button>
          )}
        </View>
      </PageFooter>
    </Page>
  );
}

export default function BankAccountSelectionScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="bank_accounts">
      <BankAccountSelectionFlow />
    </ErrorBoundary>
  );
}
