import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useBankAccounts } from '@/hooks/wealth/sip/bank-account/accounts';
import { ROUTES } from '@/lib/routes';
import { getPostBankAction } from '@/lib/signup/intent';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatBankAccountLabel,
  getBankLogoSource,
} from '@/lib/wealth/bank-branding';
import { useOnboardingStore } from '@/store/onboarding';

export default function SelectLinkedBankAccountsScreen() {
  const flow = useBankAccounts();
  const productInterest =
    useOnboardingStore((s) => s.productInterest) ?? 'invest';

  async function proceed() {
    if (!flow.isVerified) return;
    if (getPostBankAction(productInterest) === 'unlock-credit') {
      router.replace(ROUTES.borrowUnlock);
      return;
    }
    if (!(await flow.selectForOrder())) return;
    router.replace('/wealth/sip/bank-account/mandate' as never);
  }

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
      {flow.loading ? (
        <View className="gap-space-8">
          <CardSkeleton height={7} />
          <CardSkeleton height={7} />
        </View>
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
          onAction={() => router.push(ROUTES.bankAccountAdd)}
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
            onPress={() => router.push(ROUTES.bankAccountAdd)}
          >
            + Add another bank account
          </Button>
        </View>
      )}
      <PageFooter>
        <View className="w-full gap-space-8">
          {flow.verificationFailed ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-semantic-error',
              })}
            >
              {flow.verificationMessage}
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
                  : 'Verification in progress'}
          </Button>
        </View>
      </PageFooter>
    </Page>
  );
}
