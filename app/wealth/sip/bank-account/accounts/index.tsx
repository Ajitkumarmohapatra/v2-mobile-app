import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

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
import { AppRoute, href } from '@/lib/routes';
import { getPostBankAction } from '@/lib/signup/intent';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatBankAccountLabel,
  getBankLogoSource,
} from '@/lib/wealth/bank-branding';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';

const FLOW = 'wealth_bank_setup';

function SelectLinkedBankAccounts() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useBankAccounts({
    investmentOrderId: sipOrder.investmentOrderId,
    order: sipOrder.order,
    orderLoading:
      sipOrder.orderQuery.isLoading || sipOrder.orderQuery.isFetching,
    orderError: sipOrder.orderQuery.isError,
    retryOrder: sipOrder.orderQuery.refetch,
  });

  // Product interest is owned by the lead; the local store is only a mirror and
  // is empty after a reinstall, which would route a borrow user into the
  // invest mandate flow.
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
      if (getPostBankAction(productInterest) === 'unlock-credit') {
        router.replace(href(AppRoute.BorrowUnlock));
        return;
      }
      if (!(await flow.selectForOrder())) return;
      router.replace(sipOrder.route(AppRoute.SipBankAccountMandate));
    }, [flow, productInterest, sipOrder]),
  );

  // The verification verdict is the more urgent of the two; a selection failure
  // shows in the same slot once there is no verification message to display.
  const footerMessage = flow.verificationMessage ?? flow.actionError;

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Select bank account"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
      />
      <Stepper currentStep={3} totalSteps={7} />
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        Your linked bank accounts
      </Text>
      {flow.loading || flow.awaitingRow ? (
        <View className="gap-space-8">
          <CardSkeleton height={7} />
          <CardSkeleton height={7} />
        </View>
      ) : flow.settleFailed ? (
        // Verification reported success but the account has not appeared yet.
        // Retry re-reads the list — it must not start a second ₹1 request for
        // an account the server is already creating.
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
            router.push(sipOrder.route(AppRoute.SipBankAccountAdd))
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
                bankLabel: formatBankAccountLabel(
                  account.bankName,
                  account.accountNumber,
                ),
                logo: getBankLogoSource(account.ifscCode),
                verified: Boolean(account.isVerified),
              }}
              selected={flow.selectedId === account.id}
              onPress={() => flow.setSelectedId(account.id)}
            />
          ))}
          <Button
            variant="link"
            onPress={() =>
              router.push(sipOrder.route(AppRoute.SipBankAccountAdd))
            }
          >
            + Add another bank account
          </Button>
        </View>
      )}
      <PageFooter>
        <View className="w-full gap-space-8">
          {footerMessage ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-semantic-error',
              })}
            >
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
                  : flow.verificationUnreadable
                    ? 'Verification unavailable'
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
