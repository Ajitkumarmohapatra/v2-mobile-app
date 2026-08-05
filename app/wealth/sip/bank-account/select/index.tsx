import { router, useIsFocused } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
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
import { getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import {
  AppRoute,
  href,
  routeWithSearchParams,
  sipDetailsRoute,
} from '@/lib/routes';
import { getPostBankAction } from '@/lib/signup/intent';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import {
  classifyMandateLookup,
  isMandateLookupBlockingBankSelection,
} from '@/lib/wealth/mandate-status';
import {
  isSipBankSelectionOrderFailure,
  resolveSipBankSelectionCtaState,
} from '@/lib/wealth/sip-bank-selection-cta';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';

const FLOW = 'wealth_bank_setup';
function SelectLinkedBankAccounts() {
  const sipOrder = useSipInvestmentOrderRoute();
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
    errorStatus: mandateStatusQuery.isError
      ? (getErrorStatus(mandateStatusQuery.error) ?? undefined)
      : undefined,
    status: mandateStatusQuery.data?.status,
  });
  const mandateLocked =
    mandateLookup === 'locked' || mandateLookup === 'approved';
  const mandateLookupBlocked = isMandateLookupBlockingBankSelection(
    Boolean(sipOrder.investmentOrderId),
    mandateLookup,
  );

  const flow = useBankAccounts({
    investmentOrderId: sipOrder.investmentOrderId,
    order: sipOrder.order,
    orderLoading,
    orderError: sipOrder.orderQuery.isError,
    retryOrder: sipOrder.orderQuery.refetch,
    mandateLocked,
    screenFocused,
  });
  const mandateBankUnavailable =
    mandateLocked &&
    !flow.loading &&
    !flow.error &&
    (!flow.lockedBankId ||
      !flow.accounts.some((account) => account.id === flow.lockedBankId));
  const selectionBlocked = mandateLookupBlocked || mandateBankUnavailable;
  const ctaState = resolveSipBankSelectionCtaState({
    selectedId: flow.selectedId,
    selectedVerified: flow.isVerified,
    orderRequired,
    initialOrderLoading: orderLoading,
    orderLoaded: Boolean(sipOrder.order),
    selectionBlocked,
    upsertPending: flow.selectionSubmitting,
  });

  const leadProductInterest = useLeadStore(
    (s) => s.currentLead?.productInterest,
  );
  const localProductInterest = useOnboardingStore((s) => s.productInterest);
  const productInterest =
    leadProductInterest === 'lamf' || localProductInterest === 'lamf'
      ? 'lamf'
      : 'invest';

  const proceed = useSubmitGuard(
    useCallback(async () => {
      if (!flow.isVerified || selectionBlocked) return;
      // The borrow hand-off belongs to bank setup entered *without* an order.
      // Carrying an investment order here means the user is mid-SIP, and a
      // stale `lamf` lead must not abandon it one step before the mandate.
      if (
        !sipOrder.investmentOrderId &&
        getPostBankAction(productInterest) === 'unlock-credit'
      ) {
        router.replace(href(AppRoute.BorrowUnlock));
        return;
      }
      if (!(await flow.selectForOrder())) return;
      router.replace(sipOrder.route(AppRoute.SipBankAccountMandate));
    }, [flow, productInterest, selectionBlocked, sipOrder]),
  );

  const editSelectedAccount = useCallback(() => {
    if (!flow.selectedId) return;
    router.push(
      routeWithSearchParams(sipOrder.route(AppRoute.WealthBankAccountAdd), {
        bankAccountId: flow.selectedId,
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

  const goBackToOrder = useCallback(() => {
    if (!sipOrder.investmentOrderId) {
      returnToScreen(href(AppRoute.Home));
      return;
    }
    returnToScreen(sipDetailsRoute(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(goBackToOrder);

  const footerMessage = flow.verificationMessage ?? flow.actionError;

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        pageName=""
        leftContent={<IconButton variant="back" onPress={goBackToOrder} />}
      />
      <Stepper
        currentStep={SIP_SETUP_STEP.bankAccount}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />
      <PageHeading highlightedText="bank account" leadingText="Select" />
      {flow.loading ||
      flow.awaitingRow ||
      orderLoading ||
      mandateLookup === 'loading' ? (
        <View className="gap-2">
          <CardSkeleton height={7} />
          <CardSkeleton height={7} />
        </View>
      ) : orderFailed ? (
        <FeedbackState
          actionLabel="Retry"
          description="We need the current investment order before a bank can be linked. Check your connection and try again."
          loading={sipOrder.orderQuery.isFetching}
          title="Couldn't load this SIP"
          onAction={() => void sipOrder.orderQuery.refetch()}
        />
      ) : mandateLookup === 'error' ? (
        <FeedbackState
          actionLabel="Retry"
          description="We need the current AutoPay status before this bank can be changed. Check your connection and try again."
          loading={mandateStatusQuery.isFetching}
          title="Couldn't confirm AutoPay"
          onAction={() => void mandateStatusQuery.refetch()}
        />
      ) : mandateLookup === 'failed' ? (
        <FeedbackState
          actionLabel="Back to SIP"
          description="This investment order can no longer reuse the declined AutoPay mandate."
          title="AutoPay was not approved"
          onAction={goBackToOrder}
        />
      ) : mandateBankUnavailable ? (
        <FeedbackState
          actionLabel="Retry"
          description="AutoPay is tied to a bank account that is not available in the current account list."
          loading={flow.fetching}
          title="Linked bank unavailable"
          onAction={() => void flow.retry()}
        />
      ) : flow.settleFailed ? (
        <FeedbackState
          actionLabel="Check again"
          description="Your verification went through and the account is still being linked. This can take a moment."
          loading={flow.fetching}
          title="Still linking your account"
          onAction={flow.retryFetch}
        />
      ) : flow.error ? (
        <FeedbackState
          actionLabel="Retry"
          description="Check your connection and try again."
          loading={flow.fetching}
          title="Couldn't load your bank accounts"
          onAction={() => void flow.retry()}
        />
      ) : flow.empty ? (
        <FeedbackState
          actionLabel="Add bank account"
          description="Fetch it securely with a ₹1 UPI check, or enter the details manually."
          title="No linked bank account"
          onAction={() =>
            router.push(sipOrder.route(AppRoute.WealthBankAccountAdd))
          }
        />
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
                status={flow.verificationActionLoading ? 'disabled' : 'default'}
                onPress={() => void flow.recheckVerification()}
              >
                Check verification again
              </Button>
              {flow.canEditSelected ? (
                <Button variant="link" onPress={editSelectedAccount}>
                  Edit bank details
                </Button>
              ) : null}
            </>
          ) : null}
          {mandateLocked || selectionBlocked ? null : (
            <Button
              variant="link"
              onPress={() =>
                router.push(sipOrder.route(AppRoute.WealthBankAccountAdd))
              }
            >
              + Add another bank account
            </Button>
          )}
        </View>
      )}
      <PageFooter>
        <View className="w-full gap-2">
          {footerMessage ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {footerMessage}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={ctaState.disabled ? 'disabled' : 'default'}
            onPress={() => void proceed()}
          >
            {ctaState.submitting
              ? 'Checking account…'
              : flow.isVerified
                ? 'Continue'
                : flow.verificationFailed
                  ? 'Verification failed'
                  : flow.verificationUnreadable || flow.verificationUnavailable
                    ? 'Verification unavailable'
                    : flow.verificationStalled
                      ? 'Still verifying'
                      : 'Verification in progress'}
          </Button>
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
