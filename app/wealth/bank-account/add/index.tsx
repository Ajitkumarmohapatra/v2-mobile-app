import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { AddBankChoiceDrawer } from '@/components/app/wealth/sip/bank-account/add/add-bank-choice-drawer';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  const sipOrder = useSipInvestmentOrderRoute();
  const { bankAccountId } = useLocalSearchParams<{ bankAccountId?: string }>();
  const nextRoute = sipOrder.investmentOrderId
    ? sipOrder.route(AppRoute.SipBankAccountSelect)
    : href(AppRoute.Home);
  const { onBack } = useScreenBack(nextRoute);
  const flow = useAddBankAccount(() => router.replace(nextRoute), {
    bankAccountId: Array.isArray(bankAccountId)
      ? bankAccountId[0]
      : bankAccountId,
  });
  const [showBankChoice, setShowBankChoice] = useState(!flow.isEditing);

  if (flow.fetching) {
    return (
      <Page contentClassName="gap-6">
        <Stepper currentStep={3} totalSteps={7} />
        <PageHeading leadingText="Enter your " highlightedText="bank details" />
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
    <Page>
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <Stepper currentStep={3} totalSteps={7} />
      <View className="mt-4 w-full flex-1 gap-6">
        <View className="gap-1">
          <PageHeading
            leadingText={flow.isEditing ? 'Edit your' : 'Add your'}
            highlightedText="bank account"
          />
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            <Numerals>
              {flow.isEditing
                ? 'Re-enter the account number and check the details. We verify the account again after you save.'
                : 'Mandated by SEBI to re-confirm details of the account holder'}
            </Numerals>
          </Text>
        </View>
        <View className="gap-6 rounded-small-card bg-bg-card p-4">
          <TextInput
            error={flow.fieldErrors.holderName}
            label="Account holder name"
            placeholder="Name as per bank records"
            required
            shakeSignal={flow.shakeSignal.holderName}
            value={flow.holderName}
            onChangeText={flow.setHolderName}
          />
          <TextInput
            error={flow.fieldErrors.accountNumber}
            keyboardType="number-pad"
            label="Account number"
            placeholder="Enter 9–18 digit account number"
            required
            shakeSignal={flow.shakeSignal.accountNumber}
            value={flow.accountNumber}
            onChangeText={flow.setAccountNumber}
          />
          <TextInput
            keyboardType="number-pad"
            label="Re-enter account number"
            placeholder="Re-enter account number"
            required
            value={flow.reAccountNumber}
            onChangeText={flow.setReAccountNumber}
            error={flow.fieldErrors.reAccountNumber}
            shakeSignal={flow.shakeSignal.reAccountNumber}
          />
          <TextInput
            autoCapitalize="characters"
            error={flow.fieldErrors.ifsc ?? flow.ifscError}
            helperText={flow.ifscLoading ? 'Looking up IFSC…' : undefined}
            label="IFSC code"
            placeholder="e.g. HDFC0001234"
            required
            shakeSignal={flow.shakeSignal.ifsc}
            value={flow.ifsc}
            onChangeText={flow.setIfsc}
          />
          {flow.resolvedBank ? (
            <View className="flex-row items-center gap-2">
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
      </View>
      {flow.error ? (
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
          {flow.error}
        </Text>
      ) : null}
      <PageFooter>
        <View className="flex-row items-center justify-center gap-1">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={ShieldCheck}
            size={16}
          />
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Encrypted end-to-end. We never store your full account number.
          </Text>
        </View>
        <Button
          size="lg"
          widthStyle="fill"
          status={flow.loading ? 'disabled' : 'default'}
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

      <AddBankChoiceDrawer
        visible={!flow.isEditing && showBankChoice}
        onFetchUpi={() => {
          setShowBankChoice(false);
          void flow.fetchBank();
        }}
        onEnterManually={() => setShowBankChoice(false)}
      />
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
