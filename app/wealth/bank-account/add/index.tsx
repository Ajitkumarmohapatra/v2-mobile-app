import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  const sipOrder = useSipInvestmentOrderRoute();
  // Correcting an account the bank rejected reuses this exact form: same
  // fields, same validation, and core-server re-runs verification on save.
  const { bankAccountId } = useLocalSearchParams<{ bankAccountId?: string }>();

  /**
   * Where adding an account leads.
   *
   * With an investment order in the route this is one continuous run — the
   * account exists to fund *that* SIP — so it hands off to selection, which
   * links the account to the order and moves on to the mandate.
   *
   * Without one there is nothing to select *for*: the selection screen cannot
   * link an account to an order it does not have, and would sit on "your
   * investment is still loading". Bank setup was the last thing onboarding
   * owed, so the user lands on the dashboard and starts a SIP when they want.
   */
  const nextRoute = sipOrder.investmentOrderId
    ? sipOrder.route(AppRoute.SipBankAccountSelect)
    : href(AppRoute.Home);
  // Backing out of an abandoned entry goes to the same place as saving, so it
  // can never dead-end.
  const { onBack } = useScreenBack(nextRoute);
  const flow = useAddBankAccount(() => router.replace(nextRoute), {
    bankAccountId: Array.isArray(bankAccountId)
      ? bankAccountId[0]
      : bankAccountId,
  });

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
        pageName={flow.isEditing ? 'Edit bank' : 'Add bank'}
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <Stepper currentStep={3} totalSteps={7} />
      <View className="gap-space-8">
        <Text className="text-mobilleading-[120%] font-mulish-bold leading-120 text-text-primary">
          {flow.isEditing ? 'Edit your bank account' : 'Add your bank account'}
        </Text>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          <Numerals>
            {flow.isEditing
              ? 'Re-enter the account number and check the details. We verify the account again after you save.'
              : 'Fetch securely with a ₹1 UPI check (auto-refunded), or enter the details manually.'}
          </Numerals>
        </Text>
      </View>
      {/* The ₹1 fetch creates a new account, so it has no place in an edit. */}
      {flow.isEditing ? null : (
        <>
          <Button
            size="lg"
            widthStyle="fill"
            status={flow.loading ? 'loading' : 'default'}
            onPress={() => void flow.fetchBank()}
          >
            Fetch bank account securely
          </Button>
          <View className="items-center">
            <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
              or enter manually
            </Text>
          </View>
        </>
      )}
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
                className="font-mulish text-mobile-body-text leading-[150%] text-text-primary"
                numberOfLines={1}
              >
                {flow.resolvedBank.bankName}
              </Text>
              <Text
                className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
                numberOfLines={1}
              >
                {flow.resolvedBank.branchName}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
      {flow.error ? (
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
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
          {flow.loading
            ? flow.isEditing
              ? 'Saving details…'
              : 'Adding account…'
            : flow.isEditing
              ? 'Save details'
              : 'Confirm details'}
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
