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
import {
  ACCOUNT_NUMBER_MAX_LENGTH,
  HOLDER_NAME_MAX_LENGTH,
  IFSC_LENGTH,
} from '@/lib/wealth/bank-account-input';
import { canReturnToOrderScreen } from '@/lib/wealth/sip-navigation';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  const sipOrder = useSipInvestmentOrderRoute();
  const { bankAccountId } = useLocalSearchParams<{ bankAccountId?: string }>();
  const nextRoute = sipOrder.investmentOrderId
    ? sipOrder.route(AppRoute.SipBankAccountSelect)
    : href(AppRoute.Home);
  // Back is not the flow's next step. The select screen reads this order back
  // by ID, so sending Back there after that read failed only swaps this screen
  // for "Couldn't load this SIP" — leave the order's screens instead.
  const backRoute = canReturnToOrderScreen({
    investmentOrderId: sipOrder.investmentOrderId,
    orderLoaded: Boolean(sipOrder.order),
    orderError: sipOrder.orderQuery.isError,
  })
    ? nextRoute
    : href(AppRoute.Home);
  const { onBack } = useScreenBack(backRoute);
  const flow = useAddBankAccount(() => router.replace(nextRoute), {
    bankAccountId: Array.isArray(bankAccountId)
      ? bankAccountId[0]
      : bankAccountId,
  });
  const [showBankChoice, setShowBankChoice] = useState(!flow.isEditing);

  // An abandoned ₹1 attempt has to be answered before anything else — the
  // choice drawer over it would only offer to start the same thing again.
  useEffect(() => {
    if (flow.fetchUnconfirmed) setShowBankChoice(false);
  }, [flow.fetchUnconfirmed]);

  // The ₹1 check owns the whole screen while it is unresolved: one thing is
  // happening, and the way out of it belongs in the footer with every other
  // primary action in this flow — not as a small button inside a card.
  if (flow.fetching || flow.fetchUnconfirmed) {
    const waiting = flow.fetching;

    return (
      <Page keyboardAware contentClassName="gap-6">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />
        <Stepper
          currentStep={SIP_SETUP_STEP.bankAccount}
          totalSteps={SIP_SETUP_TOTAL_STEPS}
        />
        <PageHeading
          leadingText="Verify your "
          highlightedText="bank account"
        />
        <View className="flex-1 justify-center">
          <FeedbackState
            description={
              waiting
                ? "Approve the ₹1 request in your UPI app — it's refunded automatically. Keep this screen open and we'll continue the moment your bank confirms it."
                : (flow.fetchRecheckMessage ??
                  "Your bank hasn't confirmed the ₹1 request, so nothing has been added yet. Retry the check, tell us you've already approved it, or add the account by hand instead.")
            }
            icon={waiting ? Smartphone : TriangleAlert}
            title={
              waiting
                ? 'Waiting for your ₹1 approval'
                : 'Bank check not completed'
            }
            tone={waiting ? 'info' : 'warning'}
          />
        </View>
        <PageFooter>
          {waiting ? (
            <View className="w-full gap-2">
              <Button
                size="lg"
                status={flow.fetchRechecking ? 'loading' : 'default'}
                widthStyle="fill"
                onPress={() => void flow.recheckFetch()}
              >
                I&apos;ve completed it
              </Button>
              <Button variant="link" onPress={flow.resetFetch}>
                Cancel and enter details manually
              </Button>
            </View>
          ) : (
            <View className="w-full gap-2">
              <Button
                size="lg"
                status={flow.loading ? 'loading' : 'default'}
                widthStyle="fill"
                onPress={() => void flow.fetchBank()}
              >
                Retry ₹1 check
              </Button>
              <View className="flex-row items-center justify-center gap-4">
                <Button
                  status={flow.fetchRechecking ? 'loading' : 'default'}
                  variant="link"
                  onPress={() => void flow.recheckFetch()}
                >
                  I&apos;ve completed it
                </Button>
                <Button variant="link" onPress={flow.resetFetch}>
                  Enter details manually
                </Button>
              </View>
            </View>
          )}
        </PageFooter>
      </Page>
    );
  }

  return (
    <Page keyboardAware>
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <Stepper
        currentStep={SIP_SETUP_STEP.bankAccount}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />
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
            autoCapitalize="words"
            autoComplete="name"
            error={flow.fieldErrors.holderName}
            label="Account holder name"
            maxLength={HOLDER_NAME_MAX_LENGTH}
            placeholder="Name as per bank records"
            required
            shakeSignal={flow.shakeSignal.holderName}
            value={flow.holderName}
            onBlur={flow.onHolderNameBlur}
            onChangeText={flow.setHolderName}
          />
          <TextInput
            error={flow.fieldErrors.accountNumber}
            keyboardType="number-pad"
            label="Account number"
            maxLength={ACCOUNT_NUMBER_MAX_LENGTH}
            placeholder="Enter 9–18 digit account number"
            required
            shakeSignal={flow.shakeSignal.accountNumber}
            value={flow.accountNumber}
            onBlur={flow.onAccountNumberBlur}
            onChangeText={flow.setAccountNumber}
          />
          <TextInput
            error={flow.fieldErrors.reAccountNumber}
            keyboardType="number-pad"
            label="Re-enter account number"
            maxLength={ACCOUNT_NUMBER_MAX_LENGTH}
            placeholder="Re-enter account number"
            required
            shakeSignal={flow.shakeSignal.reAccountNumber}
            value={flow.reAccountNumber}
            onBlur={flow.onReAccountNumberBlur}
            onChangeText={flow.setReAccountNumber}
          />
          <TextInput
            autoCapitalize="characters"
            autoCorrect={false}
            error={flow.fieldErrors.ifsc ?? flow.ifscError}
            helperText={flow.ifscLoading ? 'Looking up IFSC…' : undefined}
            label="IFSC code"
            maxLength={IFSC_LENGTH}
            placeholder="e.g. HDFC0001234"
            required
            shakeSignal={flow.shakeSignal.ifsc}
            value={flow.ifsc}
            onBlur={flow.onIfscBlur}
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
          status={flow.loading ? 'loading' : 'default'}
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
