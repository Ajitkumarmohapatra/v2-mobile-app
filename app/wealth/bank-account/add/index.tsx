import { IconButton } from '@/components/app/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import {
  BankAccountCard,
  bankCardItem,
} from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import { BankFetchIntro } from '@/components/app/wealth/sip/bank-account/add/bank-fetch-intro';
import {
  BankNote,
  BankProgress,
  BankVerdictBadge,
} from '@/components/app/wealth/sip/bank-account/bank-progress';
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
import { useScreenBack, useScreenBackHandler } from '@/hooks/shared';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href, routeWithSearchParams } from '@/lib/routes';
import { isRpdBankFetchEnabled } from '@/lib/wealth/bank-fetch-status';
import {
  parseBankAddEntryParam,
  resolveAddBankBackHref,
} from '@/lib/wealth/sip-setup-back';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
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
  const flow = useAddBankAccount(
    (account) => {
      router.replace(
        routeWithSearchParams(nextRoute, { verifyBankAccountId: account.id }),
      );
    },
    {
      bankAccountId: Array.isArray(bankAccountId)
        ? bankAccountId[0]
        : bankAccountId,
    },
  );
  const bankFetchOffered = isRpdBankFetchEnabled() && !flow.isEditing;
  const [manualEntryRequested, setManualEntryRequested] = useState(false);
  const showsManualEntry = !bankFetchOffered || manualEntryRequested;
  const autopay = sipOrder.order?.systematic === true;
  const showManualEntry = () => {
    flow.resetFetch();
    setManualEntryRequested(true);
  };
  const back = () => {
    if (bankFetchOffered && manualEntryRequested) {
      setManualEntryRequested(false);
      return;
    }
    onBack();
  };

  useScreenBackHandler(back);

  const accountNumberRef = useRef<TextInputHandle>(null);
  const focusAccountNumber = useCallback(
    () => accountNumberRef.current?.focus(),
    [],
  );

  if (sipOrder.resolving) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader faqPage={FAQPage.BANK_ACCOUNT_ADD} />
        <CardSkeleton height={5} />
        <CardSkeleton height={16} />
      </Page>
    );
  }
  const fetched = flow.fetchedAccount;
  if (flow.fetchNeedsSelection && !fetched) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.BANK_ACCOUNT_ADD}
          pageName="Add bank account"
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />
        <PageHeading leadingText="Bank request" highlightedText="confirmed" />
        <BankNote info>
          Your ₹1 request succeeded. Choose the verified bank account you used
          to continue.
        </BankNote>
        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            onPress={() => {
              flow.finishFetch();
              router.replace(nextRoute);
            }}
          >
            Choose linked bank account
          </Button>
        </PageFooter>
      </Page>
    );
  }
  const waiting =
    flow.fetching ||
    flow.fetchUnconfirmed ||
    flow.fetchDegraded ||
    flow.fetchReconciling;
  if (fetched || flow.fetchFailed || waiting) {
    const verdict = fetched
      ? 'success'
      : flow.fetchFailed
        ? 'failed'
        : 'pending';
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.BANK_ACCOUNT_ADD}
          pageName="Add bank account"
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />
        {flow.fetchFailed ? <BankVerdictBadge failed /> : null}
        <PageHeading
          icon={fetched ? <BankVerdictBadge variant="inline" /> : undefined}
          leadingText={
            fetched
              ? 'Bank account'
              : flow.fetchFailed
                ? 'Failed to fetch your'
                : 'Checking your'
          }
          highlightedText={
            fetched ? 'verified' : flow.fetchFailed ? 'Bank Account' : 'bank'
          }
          className={flow.fetchFailed ? 'text-center' : undefined}
          highlightedTextClassName={
            flow.fetchFailed ? 'text-semantic-error' : undefined
          }
        />
        {verdict === 'pending' ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
            Mandated by SEBI to re-confirm details of the account holder
          </Text>
        ) : null}
        {fetched ? <BankAccountCard account={bankCardItem(fetched)} /> : null}
        <BankProgress mode="fetch" verdict={verdict} autopay={autopay} />
        {verdict === 'pending' ? (
          <BankNote info>
            This usually takes 10-15 seconds, keep this screen open while we
            confirm with your bank
          </BankNote>
        ) : null}
        {flow.error || flow.fetchRecheckMessage ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {flow.error ?? flow.fetchRecheckMessage}
          </Text>
        ) : null}
        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            status={flow.fetchRechecking ? 'loading' : 'default'}
            onPress={() => {
              if (fetched) {
                router.replace(nextRoute);
                return;
              }
              if (flow.fetchFailed && !flow.fetchReconciling) {
                flow.resetFetch();
                setManualEntryRequested(false);
                void flow.fetchBank();
                return;
              }
              void flow.recheckFetch();
            }}
          >
            {fetched
              ? autopay
                ? 'Setup UPI AutoPay'
                : 'Continue'
              : flow.fetchFailed && !flow.fetchReconciling
                ? 'Try again'
                : 'Check status'}
          </Button>
          {flow.fetchUnconfirmed && !flow.fetchReconciling ? (
            <Button
              size="lg"
              variant="secondary"
              widthStyle="fill"
              onPress={() => void flow.fetchBank()}
            >
              Retry adding bank with ₹1
            </Button>
          ) : null}
          {flow.fetchReconciling ? (
            <Button
              variant="link"
              widthStyle="fill"
              onPress={() => {
                flow.finishFetch();
                router.replace(nextRoute);
              }}
            >
              Choose a linked bank account
            </Button>
          ) : null}
          {flow.fetchFailed && !flow.fetchReconciling ? (
            <Button variant="link" widthStyle="fill" onPress={showManualEntry}>
              Enter bank details manually
            </Button>
          ) : null}
        </PageFooter>
      </Page>
    );
  }

  if (!showsManualEntry) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.BANK_ACCOUNT_ADD}
          pageName="Add bank account"
          leftContent={<IconButton variant="back" onPress={onBack} />}
        />
        <BankFetchIntro autopay={autopay} />
        {flow.error ? (
          <Text className="font-mulish text-mobile-secondary-text text-semantic-error">
            {flow.error}
          </Text>
        ) : null}
        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            status={flow.loading ? 'loading' : 'default'}
            onPress={() => void flow.fetchBank()}
          >
            Link bank using UPI
          </Button>
          <Button variant="link" widthStyle="fill" onPress={showManualEntry}>
            Enter bank details manually
          </Button>
        </PageFooter>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        faqPage={FAQPage.BANK_ACCOUNT_ADD}
        pageName={flow.isEditing ? 'Edit bank account' : 'Add bank account'}
        leftContent={<IconButton variant="back" onPress={back} />}
      />

      <View className="w-full gap-6">
        <View className="gap-1">
          <PageHeading
            leadingText={flow.isEditing ? 'Edit your' : 'Enter your'}
            highlightedText="bank details"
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
            label="Account holder name (As per your Aadhaar card)"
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
            label="IFSC Code (Format: ABCD0123456)"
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
