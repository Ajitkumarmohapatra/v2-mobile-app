import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  IconButton,
  type FeedbackStateProps,
} from '@/components/app/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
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
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { errorCopy, getErrorStatus, isInfraError } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { openHomeScreen } from '@/lib/home/home-navigation';
import { logApiError } from '@/lib/observability';
import { AppRoute, routeWithSearchParams } from '@/lib/routes';
import {
  canResolvePostBankAction,
  getPostBankAction,
} from '@/lib/signup/intent';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import {
  canChangeBankForMandate,
  classifyMandateLookup,
} from '@/lib/wealth/mandate-status';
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
import {
  selectOnboardingProductInterest,
  useOnboardingBootstrapStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { router, useIsFocused } from 'expo-router';
import {
  Hourglass,
  Landmark,
  Smartphone,
  TriangleAlert,
  WifiOff,
} from 'lucide-react-native';
import { useCallback, useEffect } from 'react';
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
  account_settling: {
    icon: Hourglass,
    tone: 'info',
    title: 'Still linking your account',
    description:
      'Your verification went through and the account is still being linked. This can take a moment.',
  },
  accounts_unreadable: {
    icon: WifiOff,
    tone: 'warning',
    title: "Couldn't load your bank accounts",
    description: 'Check your connection and try again.',
  },
  fetch_waiting: {
    icon: Smartphone,
    tone: 'info',
    title: 'Waiting for your ₹1 approval',
    description:
      "Approve the ₹1 request in your UPI app — it's refunded automatically. Your account appears here as soon as your bank confirms it.",
  },
  fetch_unconfirmed: {
    icon: TriangleAlert,
    tone: 'warning',
    title: 'Bank check not completed',
    description:
      "Your bank never confirmed the ₹1 request, so no account was added. Retry the check, or tell us you've already approved it and we'll look again.",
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
  linkLoading?: boolean;
}

function BankAccountSelectionFlow() {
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

  const mandateStatusQuery = useMandateStatusQuery(
    investmentOrder.investmentOrderId,
    {
      enabled: Boolean(investmentOrder.investmentOrderId) && mandateRequired,
      retry: false,
    },
  );
  const mandateLookup = classifyMandateLookup({
    enabled: Boolean(investmentOrder.investmentOrderId) && mandateRequired,
    loading:
      mandateStatusQuery.isLoading ||
      (mandateStatusQuery.isFetching && !mandateStatusQuery.data),
    errorStatus:
      mandateStatusQuery.isError && mandateStatusQuery.data === undefined
        ? (getErrorStatus(mandateStatusQuery.error) ?? undefined)
        : undefined,
    status: mandateStatusQuery.data?.status,
  });
  const mandateLocked = !canChangeBankForMandate(mandateLookup);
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
  const screenLoading = flow.loading || flow.awaitingRow || orderLoading;
  const verificationPending =
    Boolean(flow.selectedId) &&
    !flow.isVerified &&
    !flow.verificationFailed &&
    !flow.verificationStalled &&
    !flow.verificationUnreadable &&
    !flow.verificationUnavailable;
  const ownerUserId = useUserStore((state) => state.user?.id);
  const productInterest = useOnboardingBootstrapStore((state) =>
    selectOnboardingProductInterest(state, ownerUserId),
  );
  const destinationUnresolvable =
    !canResolvePostBankAction(
      productInterest,
      investmentOrder.investmentOrderId,
    ) ||
    (orderRequired && !postBankSelectionRoute);

  const ctaState = resolveSipBankSelectionCtaState({
    selectedId: flow.selectedId,
    selectedVerified: flow.isVerified,
    orderRequired,
    initialOrderLoading: orderLoading,
    orderLoaded: Boolean(investmentOrder.order),
    selectionBlocked,
    upsertPending: flow.selectionSubmitting,
    verificationPending,
    screenLoading,
    destinationUnresolvable,
  });

  const proceed = useSubmitGuard(
    useCallback(async () => {
      if (!flow.isVerified || selectionBlocked || destinationUnresolvable)
        return;
      if (
        !investmentOrder.investmentOrderId &&
        productInterest &&
        getPostBankAction(productInterest) === 'unlock-credit'
      ) {
        openHomeScreen('borrow');
        return;
      }
      if (!(await flow.selectForOrder())) return;
      if (!postBankSelectionRoute) return;
      router.replace(investmentOrder.route(postBankSelectionRoute));
    }, [
      destinationUnresolvable,
      flow,
      postBankSelectionRoute,
      productInterest,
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

  const mandateDeclinedNotice =
    mandateDeclined && !orderTerminal
      ? 'Your bank did not approve AutoPay. Continue with this account, or pick another, to try AutoPay again.'
      : undefined;
  const mandateUnreadableNotice = mandateUnreadable
    ? "We couldn't confirm this SIP's AutoPay status. You can still pick an account — we'll check again when you continue."
    : undefined;
  const destinationUnresolvableNotice = destinationUnresolvable
    ? "We couldn't work out the next step for this account. Please reopen this screen from your SIP or from Home."
    : undefined;
  const footerMessage =
    flow.verificationMessage ??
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
    settleFailed: flow.settleFailed,
    bankFetchWaiting: flow.bankFetchWaiting,
    bankFetchUnconfirmed: flow.bankFetchUnconfirmed,
    listEmpty: flow.empty,
    hasAccounts: !noAccounts,
  });

  const orderUnreadableFeedback = {
    ...BANK_SELECTION_FEEDBACK.order_unreadable,
    icon: isInfraError(orderError) ? WifiOff : TriangleAlert,
    description: `We need the current investment order before a bank can be linked. ${errorCopy(
      orderError,
      { fallback: 'Please try again in a moment.' },
    )}`,
  };

  let recovery: RecoveryAction | null = null;
  switch (screenState) {
    case 'order_unreadable':
      recovery = {
        label: 'Retry',
        loading: investmentOrder.orderQuery.isFetching,
        onPress: () => void investmentOrder.orderQuery.refetch(),
        linkLabel: leaveLabel,
        onLink: goBackToOrder,
      };
      break;
    case 'order_closed':
      recovery = {
        label: 'Start a new SIP',
        onPress: startNewSip,
        linkLabel: leaveLabel,
        onLink: goBackToOrder,
      };
      break;
    case 'mandate_bank_missing':
      recovery = {
        label: 'Retry',
        loading: flow.fetching,
        onPress: () => void flow.retry(),
        linkLabel: leaveLabel,
        onLink: goBackToOrder,
      };
      break;
    case 'account_settling':
      recovery = {
        label: 'Check again',
        loading: flow.fetching,
        onPress: flow.retryFetch,
      };
      break;
    case 'accounts_unreadable':
      recovery = {
        label: 'Retry',
        loading: flow.fetching,
        onPress: () => void flow.retry(),
      };
      break;
    case 'fetch_waiting':
      recovery = {
        label: "I've completed it",
        loading: flow.bankFetchChecking,
        onPress: () => void flow.recheckBankFetch(),
        linkLabel: 'Enter details manually',
        onLink: openAddBank,
      };
      break;
    case 'fetch_unconfirmed':
      recovery = {
        label: 'Retry ₹1 check',
        onPress: openAddBank,
        linkLabel: "I've completed it",
        linkLoading: flow.bankFetchChecking,
        onLink: () => void flow.recheckBankFetch(),
      };
      break;
    case 'no_accounts':
      recovery = { label: 'Add bank account', onPress: openAddBank };
      break;
    default:
      break;
  }

  const ctaLabel = resolveSipBankSelectionCtaLabel({
    submitting: ctaState.submitting,
    loading: screenState === 'loading',
    orderFailed,
    hasAccounts: !noAccounts,
    bankFetchWaiting: flow.bankFetchWaiting,
    bankFetchUnconfirmed: flow.bankFetchUnconfirmed,
    selectedId: flow.selectedId,
    verified: flow.isVerified,
    failed: flow.verificationFailed,
    unreadable: flow.verificationUnreadable,
    unavailable: flow.verificationUnavailable,
    stalled: flow.verificationStalled,
  });

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.BANK_ACCOUNT_SELECT}
        pageName=""
        leftContent={<IconButton variant="back" onPress={goBackToOrder} />}
      />

      <PageHeading highlightedText="bank account" leadingText="Select" />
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
        <View className="gap-2">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Your linked bank accounts
          </Text>
          {flow.accounts.map((account) => (
            <BankAccountCard
              key={account.id}
              account={{
                id: account.id,
                holderName: account.accountHolderName,
                bankName: account.bankName,
                bankAcc: account.accountNumber,
                logo: getBankLogoSource(account.ifscCode, account.bankName),
                verified: Boolean(account.isVerified),
                verificationState: flow.stateByAccountId[account.id],
              }}
              selected={flow.selectedId === account.id}
              disabled={
                selectionBlocked ||
                (mandateLocked && account.id !== flow.lockedBankId)
              }
              onPress={() => {
                if (flow.selectedId !== account.id) haptics.selection();
                flow.setSelectedId(account.id);
              }}
            />
          ))}
          {showRecovery ? (
            <>
              <Button
                variant="link"
                textClassName="text-center"
                widthStyle="fill"
                status={flow.verificationActionLoading ? 'loading' : 'default'}
                onPress={() => void flow.recheckVerification()}
              >
                Check verification again
              </Button>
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
            </>
          ) : null}
          {mandateLocked || selectionBlocked ? null : (
            <Button variant="link" onPress={openAddBank}>
              + Add another bank account
            </Button>
          )}
        </View>
      )}
      <PageFooter>
        <View className="w-full gap-2">
          {footerMessage ? (
            <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {footerMessage}
            </Text>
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
                  status={recovery.linkLoading ? 'loading' : 'default'}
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
              {ctaLabel}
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
