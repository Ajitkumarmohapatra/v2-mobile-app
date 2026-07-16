import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useBankAccounts } from '@/hooks/wealth/sip/bank-account/accounts';
import { ROUTES } from '@/lib/routes';
import { getPostBankAction } from '@/lib/signup/intent';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { useOnboardingStore } from '@/store/onboarding';

const BANK_LOGO = require('@/assets/images/bank/sbi-logo.png');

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
        <View className="bg-bg-muted h-28 w-full animate-pulse rounded-small-card" />
      ) : flow.error ? (
        <View className="gap-space-12 rounded-small-card bg-bg-card p-space-16">
          <Text className="text-semantic-error">{flow.error}</Text>
          <Button onPress={() => void flow.retry()}>Retry</Button>
        </View>
      ) : flow.empty ? (
        <View className="gap-space-12 rounded-small-card bg-bg-card p-space-16">
          <Text className="text-text-secondary">
            No linked bank account found.
          </Text>
          <Button onPress={() => router.push(ROUTES.bankAccountAdd)}>
            Add bank account
          </Button>
        </View>
      ) : (
        <View className="gap-space-8">
          {flow.accounts.map((account) => (
            <BankAccountCard
              key={account.id}
              account={{
                id: account.id,
                holderName: account.accountHolderName,
                bankLabel: `${account.bankName} • ${account.accountNumber}`,
                logo: BANK_LOGO,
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
              : 'Verification in progress'}
        </Button>
      </PageFooter>
    </Page>
  );
}
