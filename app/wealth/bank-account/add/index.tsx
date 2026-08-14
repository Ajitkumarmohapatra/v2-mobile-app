import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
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
import { useSignupProductInterest } from '@/hooks/signup/useSignupProductInterest';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import {
  parseBankAddEntryParam,
  resolveAddBankBackHref,
} from '@/lib/wealth/sip-setup-back';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_bank_setup';

function AddBankForm() {
  /**
   * The borrow flow shares this screen and has no SIP at all.
   *
   * Its hand-off arrives with no order parameter — which is exactly the shape
   * the setup-context fallback exists to repair — so without this a LAMF user
   * with a half-finished SIP from earlier in the day would finish bank setup
   * inside that SIP's flow instead of on Home. The fallback is for a *dropped*
   * order id, never for a flow that never had one.
   */
  const productInterest = useSignupProductInterest();
  const sipOrder = useSipInvestmentOrderRoute({
    fallbackToContext: productInterest !== 'lamf',
  });
  const { bankAccountId, from } = useLocalSearchParams<{
    bankAccountId?: string;
    from?: string;
  }>();
  // The order is named but unreadable. Nothing scoped to it can be trusted as a
  // destination, including the account list this screen normally continues to.
  const orderUnreadable =
    Boolean(sipOrder.investmentOrderId) &&
    sipOrder.orderQuery.isError &&
    !sipOrder.order;
  const nextRoute =
    sipOrder.investmentOrderId && !orderUnreadable
      ? sipOrder.route(AppRoute.SipBankAccountSelect)
      : href(AppRoute.Home);
  /*
    Back depends on how this screen was reached, and it can only know because
    the caller says so.

    Pushed from the account list, Back is that list — it is really behind the
    user. Onboarding, though, arrives here with `replace`: the list has never
    been on the stack, so sending Back there did not go back at all, it replaced
    this screen with one the user had not reached yet. There, Back is the flow's
    previous step, the amount screen, which carries this order's id.

    Both of those read the order back by id, so a failed read overrides the
    entry marker and Back leaves the order's screens entirely.
  */
  const backRoute = resolveAddBankBackHref({
    entry: parseBankAddEntryParam(from),
    investmentOrderId: sipOrder.investmentOrderId,
    status: sipOrder.order?.status,
    orderUnreadable,
    selectHref: nextRoute,
  });
  const { onBack } = useScreenBack(backRoute);
  const flow = useAddBankAccount(() => router.replace(nextRoute), {
    bankAccountId: Array.isArray(bankAccountId)
      ? bankAccountId[0]
      : bankAccountId,
  });
  const [showBankChoice, setShowBankChoice] = useState(!flow.isEditing);

  // Return on the name field moves to the account number rather than dismissing
  // the keyboard. `submitBehavior="submit"` inside the field keeps the keyboard
  // up across the hand-off, so it never closes and reopens between two fields.
  // The chain stops there on purpose: the number fields use a number pad, which
  // has no return key to press.
  const accountNumberRef = useRef<TextInputHandle>(null);
  const focusAccountNumber = useCallback(
    () => accountNumberRef.current?.focus(),
    [],
  );

  // An abandoned ₹1 attempt has to be answered before anything else — the
  // choice drawer over it would only offer to start the same thing again.
  useEffect(() => {
    if (flow.fetchUnconfirmed || flow.fetchDegraded) setShowBankChoice(false);
  }, [flow.fetchDegraded, flow.fetchUnconfirmed]);

  /*
    The setup context has not been read back yet, so this screen does not know
    which order it belongs to. Every destination it computes — Back, the next
    step, the drawer's own copy — would be resolved against an empty id, so it
    waits rather than answering from a blank.
  */
  if (sipOrder.resolving) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader />
        <CardSkeleton height={5} />
        <CardSkeleton height={16} />
      </Page>
    );
  }

  // The ₹1 check owns the whole screen while it is unresolved: one thing is
  // happening, and the way out of it belongs in the footer with every other
  // primary action in this flow — not as a small button inside a card.
  if (flow.fetching || flow.fetchUnconfirmed || flow.fetchDegraded) {
    /*
      Three different things, and the difference is the whole point.

      `waiting`     — the request is out and the user is expected to be in their
                      UPI app. The only state that may promise an answer.
      `unconfirmed` — they are back and nothing was confirmed. Wrong PIN, a
                      cancel, or a back press all land here: the payment page
                      tells us nothing, so this screen states what it knows
                      rather than inventing a reason.
      `unreadable`  — we cannot read the status. Not a verdict about the ₹1
                      request, and deliberately not a failure: the attempt is
                      kept so a retry cannot raise a second one.
    */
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
              <Button variant="link" onPress={flow.resetFetch}>
                Cancel and enter details manually
              </Button>
            </View>
          ) : (
            <View className="w-full gap-2">
              {/*
                An unreadable status leads with another read: the attempt may
                well have gone through, and starting a second ₹1 request to
                find out is the wrong first move.
              */}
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
              <View className="flex-row items-center justify-center gap-4">
                {phase === 'unreadable' ? (
                  <Button
                    status={flow.loading ? 'loading' : 'default'}
                    variant="link"
                    onPress={() => void flow.fetchBank()}
                  >
                    Retry ₹1 check
                  </Button>
                ) : (
                  <Button
                    status={flow.fetchRechecking ? 'loading' : 'default'}
                    variant="link"
                    onPress={() => void flow.recheckFetch()}
                  >
                    I&apos;ve completed it
                  </Button>
                )}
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
    <Page>
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <Stepper
        currentStep={SIP_SETUP_STEP.bankAccount}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />
      {/*
        Height comes from the content, never from the viewport.

        `flex-1` here read as "fill the page", but this column is the scroll
        view's content: growing it to the viewport is what caps the content at
        exactly one screen. The keyboard-aware scroller answers a keyboard by
        appending its height as padding below the body and scrolling into it —
        with a flex-grown child that padding is absorbed rather than added, the
        content stays one screen tall, and there is nothing to scroll, so the
        focused field never leaves the keyboard.
      */}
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
        <View className="gap-6 rounded-small-card bg-bg-card p-4">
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
