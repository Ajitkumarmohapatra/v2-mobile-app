import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useAddBankAccount(() =>
    router.replace(sipOrder.route(AppRoute.SipBankAccountSelect)),
  );

  if (flow.fetching) {
    return (
      <Page contentClassName="gap-space-24">
        <PageHeader pageName="Add bank" />
        <Stepper currentStep={3} totalSteps={7} />
        <FeedbackState
          actionLabel="Cancel"
          description="Approve the ₹1 request in your UPI app. It's refunded automatically. Keep this screen open."
          title="Verifying your bank…"
          onAction={flow.resetFetch}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Add bank"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
      />
      <Stepper currentStep={3} totalSteps={7} />
      <View className="gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h1, {
            colorClass: 'text-text-primary',
          })}
        >
          Add your bank account
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Fetch securely with a ₹1 UPI check (auto-refunded), or enter the
          details manually.
        </Text>
      </View>
      <Button
        size="lg"
        widthStyle="fill"
        status={flow.loading ? 'loading' : 'default'}
        onPress={() => void flow.fetchBank()}
      >
        Fetch bank account securely
      </Button>
      <View className="items-center">
        <Text className="text-text-secondary">or enter manually</Text>
      </View>
      <View className="gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <TextInput
          label="Account holder name"
          required
          value={flow.holderName}
          onChangeText={flow.setHolderName}
        />
        <TextInput
          keyboardType="number-pad"
          label="Account number"
          required
          value={flow.accountNumber}
          onChangeText={flow.setAccountNumber}
        />
        <TextInput
          keyboardType="number-pad"
          label="Re-enter account number"
          required
          value={flow.reAccountNumber}
          onChangeText={flow.setReAccountNumber}
          error={
            flow.reAccountNumber && flow.reAccountNumber !== flow.accountNumber
              ? 'Account numbers do not match'
              : undefined
          }
        />
        <TextInput
          autoCapitalize="characters"
          error={flow.ifscError}
          helperText={flow.ifscLoading ? 'Looking up IFSC…' : undefined}
          label="IFSC code"
          required
          value={flow.ifsc}
          onChangeText={flow.setIfsc}
        />
        {flow.resolvedBank ? (
          <View className="flex-row items-center gap-space-8">
            <BankLogoBadge logo={flow.resolvedBank.logo} size={28} />
            <View className="min-w-0 flex-1">
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                })}
                numberOfLines={1}
              >
                {flow.resolvedBank.bankName}
              </Text>
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
                numberOfLines={1}
              >
                {flow.resolvedBank.branchName}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
      {flow.error ? (
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-semantic-error',
          })}
        >
          {flow.error}
        </Text>
      ) : null}
      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          status={!flow.canSubmit || flow.loading ? 'disabled' : 'default'}
          onPress={() => void flow.submit()}
        >
          {flow.loading ? 'Adding account…' : 'Confirm details'}
        </Button>
      </PageFooter>
    </Page>
  );
}

export default function AddBankScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="bank_add">
      <AddBankForm />
    </ErrorBoundary>
  );
}
