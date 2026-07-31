import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { useMandateStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { useBankAccounts } from '@/hooks/wealth/sip/bank-account/accounts';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { useHaptics } from '@/lib/haptics';
import {
  AppRoute,
  href,
  routeWithSearchParams,
  sipDetailsRoute,
} from '@/lib/routes';
import { getPostBankAction } from '@/lib/signup/intent';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { isBankLockedByMandate } from '@/lib/wealth/mandate-status';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';

const FLOW = 'wealth_bank_setup';
const HEADING_CLASS =
  'font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary';

function SelectLinkedBankAccounts() {
  const sipOrder = useSipInvestmentOrderRoute();

  /**
   * Does this order already have a mandate?
   *
   * A 404 from this endpoint is the documented "no mandate yet" answer, so an
   * error is not a failure here — it is the common case on the way in.
   */
  const mandateStatusQuery = useMandateStatusQuery(sipOrder.investmentOrderId, {
    enabled: Boolean(sipOrder.investmentOrderId),
  });
  const mandateLocked = isBankLockedByMandate(mandateStatusQuery.data?.status);

  const { selection } = useHaptics();
  const flow = useBankAccounts({
    investmentOrderId: sipOrder.investmentOrderId,
    order: sipOrder.order,
    orderLoading:
      sipOrder.orderQuery.isLoading || sipOrder.orderQuery.isFetching,
    orderError: sipOrder.orderQuery.isError,
    retryOrder: sipOrder.orderQuery.refetch,
    mandateLocked,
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
      if (!flow.isVerified) return;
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
    }, [flow, productInterest, sipOrder]),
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

  const footerMessage = flow.verificationMessage ?? flow.actionError;

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName=""
        leftContent={<IconButton variant="back" onPress={goBackToOrder} />}
      />
      <Stepper currentStep={3} totalSteps={7} />
      <Text className={HEADING_CLASS}>
        <Text className="font-helvetica-bold text-text-primary">Select </Text>
        <Text className="font-helvetica-bold-italic text-brand-secondary">
          Bank Account
        </Text>
      </Text>
      <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
        Your linked bank accounts
      </Text>
      {flow.loading || flow.awaitingRow ? (
        <View className="gap-space-8">
          <CardSkeleton height={7} />
          <CardSkeleton height={7} />
        </View>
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
        <View className="gap-space-8">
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
              onPress={() => {
                // Re-tapping the row already chosen changes nothing.
                if (flow.selectedId !== account.id) selection();
                flow.setSelectedId(account.id);
              }}
            />
          ))}
          {/*
            Recovery for an account that will never verify on its own. Without
            these two the only exit from a rejected account was to add another
            one — and re-adding the same details returns the same failed row.
          */}
          {showRecovery ? (
            <>
              <Button
                variant="link"
                status={flow.actionLoading ? 'disabled' : 'default'}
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
          {mandateLocked ? null : (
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
        <View className="w-full gap-space-8">
          {footerMessage ? (
            <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-semantic-error">
              {footerMessage}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={
              !flow.selectedId || !flow.isVerified || flow.actionLoading
                ? 'disabled'
                : 'default'
            }
            onPress={() => void proceed()}
          >
            {flow.actionLoading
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
