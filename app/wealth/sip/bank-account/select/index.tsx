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

/**
 * The one state this screen is in.
 *
 * Named rather than decided inline twice, so the card and the footer button can
 * never describe different problems — a card about an abandoned ₹1 check above
 * a button offering to continue a verification is how these screens read today.
 */
const FEEDBACK: Record<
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

/** The way out of a state, always rendered in the footer where CTAs live. */
interface RecoveryCta {
  label: string;
  onPress: () => void;
  loading?: boolean;
  /** Second, lesser way out. */
  linkLabel?: string;
  onLink?: () => void;
  linkLoading?: boolean;
}

function SelectLinkedBankAccounts() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const screenFocused = useIsFocused();
  const orderRequired = Boolean(sipOrder.investmentOrderId);
  const orderLoading =
    orderRequired &&
    (sipOrder.orderQuery.isLoading ||
      (sipOrder.orderQuery.isFetching && !sipOrder.order));
  const orderFailed = isSipBankSelectionOrderFailure({
    orderRequired,
    orderError: sipOrder.orderQuery.isError,
    orderLoaded: Boolean(sipOrder.order),
  });
  const orderError = sipOrder.orderQuery.error;

  // The one state here that ends the flow outright, and the only one that
  // reported nothing. The read's own failure is logged where it happens; this
  // records the separate fact that a user was shown a dead end because of it,
  // which is what makes the state countable against the users who hit it.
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

  /**
   * Does this order already have a mandate?
   *
   * A 404 from this endpoint is the documented "no mandate yet" answer, so an
   * error is not a failure here — it is the common case on the way in.
   */
  const mandateStatusQuery = useMandateStatusQuery(sipOrder.investmentOrderId, {
    enabled: Boolean(sipOrder.investmentOrderId),
    retry: false,
  });
  const mandateLookup = classifyMandateLookup({
    enabled: Boolean(sipOrder.investmentOrderId),
    loading:
      mandateStatusQuery.isLoading ||
      (mandateStatusQuery.isFetching && !mandateStatusQuery.data),
    // A refresh error is not a new mandate outcome. TanStack retains the last
    // successful body, so cached APPROVED truth must keep the bank pinned; only
    // a cold error with no body can classify this exact-order read as missing
    // or unreadable.
    errorStatus:
      mandateStatusQuery.isError && mandateStatusQuery.data === undefined
        ? (getErrorStatus(mandateStatusQuery.error) ?? undefined)
        : undefined,
    status: mandateStatusQuery.data?.status,
  });
  /**
   * Only an *approved* mandate pins the order's bank.
   *
   * A CREATED or SUBMITTED one used to lock it too, which meant a user whose
   * authorisation was still in flight — or had just been declined and re-issued
   * — could not pick a different account, the single recovery that reliably
   * works. See `canChangeBankForMandate`.
   */
  const mandateLocked = !canChangeBankForMandate(mandateLookup);
  /**
   * The order itself, not the mandate on it, is what ends a SIP.
   *
   * A declined mandate leaves the bank unlocked and the order open, so this
   * screen stays usable: keeping the same account or picking another are both
   * valid ways to get to a second mandate attempt.
   */
  const orderTerminal = isTerminalSipStatus(sipOrder.order?.status);
  const mandateDeclined = mandateLookup === 'failed';
  /**
   * The mandate status could not be read. Worth saying, never worth blocking on:
   * this screen's job is picking an account, and the account list has nothing to
   * do with the mandate endpoint that failed.
   */
  const mandateUnreadable = mandateLookup === 'error';

  const flow = useBankAccounts({
    investmentOrderId: sipOrder.investmentOrderId,
    order: sipOrder.order,
    orderLoading,
    orderError: sipOrder.orderQuery.isError,
    retryOrder: sipOrder.orderQuery.refetch,
    mandateLocked,
    screenFocused,
  });
  /*
    Both of these once fired on reads that had simply not come back.

    `lockedBankMissing` used to be true whenever `order.bankId` was empty — which
    it is while the order is still loading — so an approved mandate plus a slow
    order read announced "Linked bank unavailable" over an empty screen. The
    resolver now requires every read it depends on to have finished.
  */
  const accountsLoaded = !flow.loading && !flow.error;
  const lockedBankMissing = resolveLockedBankMissing({
    mandateApproved: mandateLocked,
    orderLoaded: Boolean(sipOrder.order),
    accountsLoaded,
    lockedBankId: flow.lockedBankId,
    accountIds: flow.accounts.map((account) => account.id),
  });
  const selectionBlocked = isBankSelectionBlocked({
    orderTerminal,
    lockedBankMissing,
  });
  /*
    The mandate lookup is deliberately absent from this list.

    Gating the skeleton on it meant a slow — or never-settling — status read
    held the account list off screen indefinitely, which is what "no banks were
    loading" was: the accounts had arrived, and an unrelated query was keeping
    them hidden.
  */
  const screenLoading = flow.loading || flow.awaitingRow || orderLoading;
  /**
   * The bank check is still running, as opposed to having ended badly.
   *
   * Mirrors the "Verification in progress" label exactly: every terminal
   * verification state below has its own copy and its own way out, and a
   * spinner on any of them would keep promising an answer that is not coming.
   */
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
  /*
    No order and no known interest: the mandate and the borrow hand-off are the
    only two destinations, and nothing on hand chooses between them. It reaches
    the CTA so the button reads as disabled — letting it accept a tap and return
    silently is indistinguishable from a broken app.
  */
  const destinationUnresolvable = !canResolvePostBankAction(
    productInterest,
    sipOrder.investmentOrderId,
  );

  const ctaState = resolveSipBankSelectionCtaState({
    selectedId: flow.selectedId,
    selectedVerified: flow.isVerified,
    orderRequired,
    initialOrderLoading: orderLoading,
    orderLoaded: Boolean(sipOrder.order),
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
      // The borrow hand-off belongs to bank setup entered *without* an order.
      // Carrying an investment order here means the user is mid-SIP, and a
      // stale `lamf` lead must not abandon it one step before the mandate.
      if (
        !sipOrder.investmentOrderId &&
        productInterest &&
        getPostBankAction(productInterest) === 'unlock-credit'
      ) {
        // Pops to the Home already below when there is one and replaces this
        // step when there is not — either way bank setup, which is finished,
        // does not stay in the stack and no second Home is created.
        openHomeScreen('borrow');
        return;
      }
      if (!(await flow.selectForOrder())) return;
      router.replace(sipOrder.route(AppRoute.SipBankAccountMandate));
    }, [
      destinationUnresolvable,
      flow,
      productInterest,
      selectionBlocked,
      sipOrder,
    ]),
  );

  const editSelectedAccount = useCallback(() => {
    if (!flow.selectedId) return;
    router.push(
      routeWithSearchParams(sipOrder.route(AppRoute.WealthBankAccountAdd), {
        bankAccountId: flow.selectedId,
        [BANK_ADD_ENTRY_PARAM]: 'select',
      }),
    );
  }, [flow.selectedId, sipOrder]);

  /** The account could not be verified, so waiting longer changes nothing. */
  const showRecovery =
    !flow.loading &&
    !flow.empty &&
    !flow.error &&
    (flow.verificationFailed ||
      flow.verificationStalled ||
      flow.verificationUnreadable ||
      flow.verificationUnavailable);

  /*
    Back is the previous *step*, not the order's status hub.

    While an order is still at `amount_selected` its details page has nothing to
    show — no ISIN mapping to render, no instalments — so Back landed users on
    "Fund unavailable" for a SIP that was perfectly healthy and mid-setup. The
    amount screen is where they actually came from in both flows, and it carries
    this order's id. Past the edit lock, the details page is the only valid
    target and `resolveSipSetupBackHref` returns it.

    `orderUnreadable` is what keeps Back out of both when the order's own read
    has failed: every target reads it back by the same id, so any of them would
    just repeat this screen's error one step further along.
  */
  const backRoute = resolveSipSetupBackHref({
    investmentOrderId: sipOrder.investmentOrderId,
    status: sipOrder.order?.status,
    orderUnreadable: orderFailed,
  });

  const goBackToOrder = useCallback(() => {
    returnToScreen(backRoute);
  }, [backRoute]);

  useScreenBackHandler(goBackToOrder);

  // Marked as coming from this list, so Back there returns here rather than
  // stepping the user out of bank selection entirely.
  const addBankRoute = routeWithSearchParams(
    sipOrder.route(AppRoute.WealthBankAccountAdd),
    { [BANK_ADD_ENTRY_PARAM]: 'select' },
  );

  const openAddBank = useCallback(() => {
    router.push(addBankRoute);
  }, [addBankRoute]);

  // Says why the user is back on this screen. Not a takeover state: the list
  // below it is the way forward, whichever account they end up on.
  const mandateDeclinedNotice =
    mandateDeclined && !orderTerminal
      ? 'Your bank did not approve AutoPay. Continue with this account, or pick another, to try AutoPay again.'
      : undefined;
  /*
    Said, not enforced. Whether we could read the mandate has no bearing on
    whether an account can be picked, and turning this into a blocking state is
    what left users staring at "Couldn't confirm AutoPay" with no list, no
    accounts and no way to change the bank that had just been declined.
  */
  const mandateUnreadableNotice = mandateUnreadable
    ? "We couldn't confirm this SIP's AutoPay status. You can still pick an account — we'll check again when you continue."
    : undefined;
  /*
    Says why Continue is disabled. Without it the button is simply dead: the
    label still reads "Continue" because the account really is verified — what
    is missing is the step after this one, which only the order or the user's
    product interest can name.
  */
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
  const leaveLabel = sipSetupBackLabel(sipOrder.investmentOrderId, orderFailed);

  /*
    Decided by `resolveBankSelectState`, whose input has no field for the mandate
    lookup — so no edit to this screen can make an unreadable, slow or
    unrecognised AutoPay status hide the account list again.
  */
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

  /**
   * What actually went wrong, rather than what usually goes wrong.
   *
   * The static copy blames the connection, which is a guess this screen does
   * not have to make: the error object says whether it was the network, a rate
   * limit, or the server, and telling a user to check a connection that is
   * working is how a backend failure turns into a support ticket about wifi.
   */
  const orderUnreadableFeedback = {
    ...FEEDBACK.order_unreadable,
    icon: isInfraError(orderError) ? WifiOff : TriangleAlert,
    description: `We need the current investment order before a bank can be linked. ${errorCopy(
      orderError,
      { fallback: 'Please try again in a moment.' },
    )}`,
  };

  // Every state that is not the list itself carries its own way out, in the
  // footer. A small outline button inside a card does not read as the way
  // forward, and pairing one with a permanently disabled CTA below it reads as
  // no way forward at all.
  let recovery: RecoveryCta | null = null;
  switch (screenState) {
    case 'order_unreadable':
      recovery = {
        label: 'Retry',
        loading: sipOrder.orderQuery.isFetching,
        onPress: () => void sipOrder.orderQuery.refetch(),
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
        // Centred rather than parked under the heading: a lone card at the top
        // of an otherwise empty screen reads as a page that failed to finish
        // loading, which is exactly the wrong thing for a state to say.
        <View className="flex-1 justify-center">
          <FeedbackState
            {...(screenState === 'order_unreadable'
              ? orderUnreadableFeedback
              : FEEDBACK[screenState])}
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
                // Re-tapping the row already chosen changes nothing.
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

export default function SelectLinkedBankAccountsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="bank_accounts">
      <SelectLinkedBankAccounts />
    </ErrorBoundary>
  );
}
