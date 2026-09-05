import { FeedbackState, IconButton } from '@/components/app/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { AddBankChoiceDrawer } from '@/components/app/wealth/sip/bank-account/add/add-bank-choice-drawer';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  TextInput,
  type TextInputHandle,
} from '@/components/ui-v2/input/text-input';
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
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import {
  parseBankAddEntryParam,
  resolveAddBankBackHref,
} from '@/lib/wealth/sip-setup-back';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const { bankAccountId, from } = useLocalSearchParams<{
    bankAccountId?: string;
    from?: string;
  }>();
  const orderUnreadable =
    Boolean(sipOrder.investmentOrderId) &&
    sipOrder.orderQuery.isError &&
    !sipOrder.order;
  const nextRoute =
    sipOrder.investmentOrderId && !orderUnreadable
      ? sipOrder.route(AppRoute.SipBankAccountSelect)
      : href(AppRoute.Home);
  const backRoute = resolveAddBankBackHref({
    entry: parseBankAddEntryParam(from),
    investmentOrderId: sipOrder.investmentOrderId,
    status: sipOrder.order?.status,
    orderUnreadable,
    setupJourney: sipOrder.setupJourney,
    selectHref: nextRoute,
  });
  const { onBack } = useScreenBack(backRoute);
  const flow = useAddBankAccount(() => router.replace(nextRoute), {
    bankAccountId: Array.isArray(bankAccountId)
      ? bankAccountId[0]
      : bankAccountId,
  });
  const [showBankChoice, setShowBankChoice] = useState(!flow.isEditing);

  const accountNumberRef = useRef<TextInputHandle>(null);
  const focusAccountNumber = useCallback(
    () => accountNumberRef.current?.focus(),
    [],
  );

  useEffect(() => {
    if (flow.fetchUnconfirmed || flow.fetchDegraded) setShowBankChoice(false);
  }, [flow.fetchDegraded, flow.fetchUnconfirmed]);

  if (sipOrder.resolving) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader faqPage={FAQPage.BANK_ACCOUNT_ADD} />
        <CardSkeleton height={5} />
        <CardSkeleton height={16} />
      </Page>
    );
  }
  if (flow.fetching || flow.fetchUnconfirmed || flow.fetchDegraded) {
    const phase = flow.fetching
      ? 'waiting'
      : flow.fetchUnconfirmed
        ? 'unconfirmed'
        : 'unreadable';
    const waiting = phase === 'waiting';

    const COPY = {
      waiting: {
        title: 'Waiting for your ₹1 approval',
        description:
          "Approve the ₹1 request in your UPI app — it's refunded automatically. Keep this screen open and we'll continue the moment your bank confirms it.",
        icon: Smartphone,
        tone: 'info' as const,
      },
      unconfirmed: {
        title: 'Bank check not completed',
        description:
          flow.fetchRecheckMessage ??
          "Your bank hasn't confirmed the ₹1 request, so nothing has been added yet. Retrying starts a fresh ₹1 request — if the earlier one is still open in your UPI app, ignore it. Either way, ₹1 is refunded automatically.",
        icon: TriangleAlert,
        tone: 'warning' as const,
      },
      unreadable: {
        title: "Couldn't check with your bank",
        description: flow.fetchDegradedMessage,
        icon: TriangleAlert,
        tone: 'warning' as const,
      },
    }[phase];

    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.BANK_ACCOUNT_ADD}
          pageName="Verify bank account"
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />

        <PageHeading leadingText="Verify your" highlightedText="bank account" />
        <View className="flex-1 justify-center">
          <FeedbackState {...COPY} />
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
              <Button
                variant="link"
                widthStyle="fill"
                textClassName="text-center"
                onPress={flow.resetFetch}
              >
                Cancel and enter details manually
              </Button>
            </View>
          ) : (
            <View className="w-full gap-2">
              <Button
                size="lg"
                status={
                  (phase === 'unreadable' ? flow.fetchRechecking : flow.loading)
                    ? 'loading'
                    : 'default'
                }
                widthStyle="fill"
                onPress={() =>
                  phase === 'unreadable'
                    ? void flow.recheckFetch()
                    : void flow.fetchBank()
                }
              >
                {phase === 'unreadable' ? 'Check again' : 'Retry ₹1 check'}
              </Button>
              {phase === 'unreadable' ? (
                <Button
                  status={flow.loading ? 'loading' : 'default'}
                  variant="link"
                  widthStyle="fill"
                  textClassName="text-center"
                  onPress={() => void flow.fetchBank()}
                >
                  Retry ₹1 check
                </Button>
              ) : (
                <Button
                  status={flow.fetchRechecking ? 'loading' : 'default'}
                  variant="link"
                  widthStyle="fill"
                  textClassName="text-center"
                  onPress={() => void flow.recheckFetch()}
                >
                  I&apos;ve completed it
                </Button>
              )}
              <Button
                variant="link"
                widthStyle="fill"
                textClassName="text-center"
                onPress={flow.resetFetch}
              >
                Enter details manually
              </Button>
            </View>
          )}
        </PageFooter>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        faqPage={FAQPage.BANK_ACCOUNT_ADD}
        pageName={flow.isEditing ? 'Edit bank account' : 'Add bank account'}
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />

      <View className="w-full gap-6">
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
        <View className="gap-6  rounded-xl  bg-bg-card p-4">
          <TextInput
            error={flow.fieldErrors.holderName}
            label="Account holder name"
            placeholder="Name as per bank records"
            required
            shakeSignal={flow.shakeSignal.holderName}
            validation="external"
            value={flow.holderName}
            variant="holderName"
            onBlur={flow.onHolderNameBlur}
            onChangeText={flow.setHolderName}
            onSubmitEditing={focusAccountNumber}
          />
          <TextInput
            ref={accountNumberRef}
            error={flow.fieldErrors.accountNumber}
            label="Account number"
            placeholder="Enter 9–18 digit account number"
            required
            shakeSignal={flow.shakeSignal.accountNumber}
            validation="external"
            value={flow.accountNumber}
            variant="accountNumber"
            onBlur={flow.onAccountNumberBlur}
            onChangeText={flow.setAccountNumber}
          />
          <TextInput
            error={flow.fieldErrors.reAccountNumber}
            label="Re-enter account number"
            placeholder="Re-enter account number"
            required
            shakeSignal={flow.shakeSignal.reAccountNumber}
            validation="external"
            value={flow.reAccountNumber}
            variant="accountNumber"
            onBlur={flow.onReAccountNumberBlur}
            onChangeText={flow.setReAccountNumber}
          />
          <TextInput
            error={flow.fieldErrors.ifsc ?? flow.ifscError}
            helperText={flow.ifscLoading ? 'Looking up IFSC…' : undefined}
            label="IFSC code"
            placeholder="e.g. HDFC0001234"
            required
            shakeSignal={flow.shakeSignal.ifsc}
            validation="external"
            value={flow.ifsc}
            variant="ifsc"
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
        <View className="w-full flex-row items-start justify-center gap-1 px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide">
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
