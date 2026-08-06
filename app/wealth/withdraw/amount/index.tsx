import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  useRedemptionInfoQuery,
} from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { haptics, useShakeOnSignal } from '@/lib/feedback';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { cn, formatRupees, parseRupees } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

const FLOW = 'wealth_withdraw';
/** Longest amount the field accepts. */
const MAX_AMOUNT_DIGITS = 9;

/**
 * Advance width of one glyph in the mono display face, as a fraction of the
 * font size. `TextInput` never sizes to its content, so without an explicit
 * width the digits are clipped from the left — the field scrolls to the caret
 * and only the tail of the amount stays on screen.
 */
const GLYPH_RATIO = 0.6;
/** Display size from the design, used whenever the amount still fits. */
const MAX_FONT_SIZE = 72;
/** Floor for the longest amount, so nine digits stay readable rather than cut. */
const MIN_FONT_SIZE = 32;
/** `Page` insets (px-4 both sides) plus slack for the caret. */
const ROW_INSET = 40;

interface RedeemableFund {
  fundId: string;
  /** Redeemable amount, exactly as core-server floored it. */
  maxRedemptionAmount: number;
  /** Scheme name from `GET /wealth/funds`; null when the fund is not listed. */
  name: string | null;
}

function WithdrawAmountFlow() {
  const query = useRedemptionInfoQuery();
  // `redemption/info` carries no scheme name, so the fund list is joined in for
  // it — the same join V1 does. A fund missing from that list keeps its id
  // rather than borrowing another fund's name.
  const fundsQuery = useFundsQuery();
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const [helpVisible, setHelpVisible] = useState(false);
  const [amountText, setAmountText] = useState(() =>
    draft.amount && draft.amount > 0 ? String(Math.round(draft.amount)) : '',
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [amountShakeSignal, setAmountShakeSignal] = useState(0);
  const amountShakeStyle = useShakeOnSignal(amountShakeSignal);
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdraw));
  const { width: windowWidth } = useWindowDimensions();

  const funds = useMemo<RedeemableFund[]>(() => {
    const namesById = new Map(
      (fundsQuery.data ?? []).map((fund) => [
        fund.fundId,
        fund.schemeName?.trim() || fund.fundName?.trim() || null,
      ]),
    );
    return (query.data ?? [])
      .filter(
        (item) =>
          Boolean(item.fundId?.trim()) && Number(item.maxRedemptionAmount) > 0,
      )
      .map((item) => ({
        fundId: item.fundId,
        maxRedemptionAmount: Math.max(0, Number(item.maxRedemptionAmount) || 0),
        name: namesById.get(item.fundId) ?? null,
      }));
  }, [fundsQuery.data, query.data]);

  const selected =
    funds.find((fund) => fund.fundId === draft.fundId) ?? funds[0] ?? null;
  const maxAmount = selected?.maxRedemptionAmount ?? 0;
  const amount = parseRupees(amountText);
  const touched = amountText.length > 0;

  // Grouped for reading; the raw digits stay in `amountText`, so a separator is
  // never re-parsed as value.
  const displayAmount = amountText
    ? Number(amountText).toLocaleString('en-IN')
    : '';

  // The ₹ and the amount are one line: size the type so that whole line fits the
  // screen, then give the field exactly the width its text needs. Without both,
  // a long amount is silently clipped at the left edge of the field.
  const { amountFontSize, amountFieldWidth } = useMemo(() => {
    const lineChars = Math.max(1, displayAmount.length) + 1; // + the ₹ glyph
    const fitted = Math.floor(
      (windowWidth - ROW_INSET) / (lineChars * GLYPH_RATIO),
    );
    const fontSize = Math.min(
      MAX_FONT_SIZE,
      Math.max(MIN_FONT_SIZE, Number.isFinite(fitted) ? fitted : MAX_FONT_SIZE),
    );
    return {
      amountFontSize: fontSize,
      amountFieldWidth: Math.ceil(
        Math.max(1, displayAmount.length) * fontSize * GLYPH_RATIO,
      ),
    };
  }, [displayAmount, windowWidth]);

  // Keep the draft pointed at a fund that is still redeemable. With the folio
  // screen gone this is the only place the fund is chosen, so a stale id from a
  // previous visit must not survive into the confirm step.
  useEffect(() => {
    if (!selected) return;
    if (draft.fundId !== selected.fundId) setDraft({ fundId: selected.fundId });
  }, [draft.fundId, selected, setDraft]);

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/redemption/info',
      flow: FLOW,
      screen: 'amount',
      action: 'load',
    });
  }, [query.error]);

  /**
   * Only the two rules core-server actually enforces: positive, and within the
   * redeemable amount (`@IsPositive` plus `assertSufficientRedeemable`). There
   * is no minimum or unit multiple anywhere in the redemption path, so adding
   * one here would block withdrawals the backend would have accepted.
   */
  const amountError = !touched
    ? submitAttempted
      ? 'Enter an amount greater than ₹0.'
      : undefined
    : amount <= 0
      ? 'Enter an amount greater than ₹0.'
      : amount > maxAmount
        ? `You can withdraw up to ${formatRupees(maxAmount)}.`
        : undefined;

  const canContinue = touched && amount > 0 && !amountError && maxAmount > 0;

  const runRetry = useCallback(async () => {
    try {
      await Promise.all([
        query.refetch({ throwOnError: true }),
        fundsQuery.refetch(),
      ]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemption/info',
        flow: FLOW,
        screen: 'amount',
        action: 'retry',
      });
      haptics.error();
    }
  }, [fundsQuery, query]);
  const retry = useSubmitGuard(runRetry);

  const handleAmountChange = useCallback((text: string): void => {
    // Digits only. The value is grouped for display but never stored grouped,
    // so a separator can never be re-parsed as value and the caret cannot land
    // inside a comma the user did not type.
    setAmountText(text.replace(/\D/g, '').slice(0, MAX_AMOUNT_DIGITS));
    setSubmitAttempted(false);
  }, []);

  const goToConfirm = useCallback(() => {
    setSubmitAttempted(true);
    if (!selected || !canContinue) {
      setAmountShakeSignal((signal) => signal + 1);
      haptics.error();
      return;
    }
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
      screen_is_overview: false,
      amount_is_maximum: amount === maxAmount,
    });
    setDraft({ fundId: selected.fundId, amount });
    router.push(href(AppRoute.WealthWithdrawConfirm));
  }, [amount, canContinue, maxAmount, selected, setDraft]);

  if (query.isLoading && !query.data) {
    return (
      <Page keyboardAware contentClassName="gap-4">
        <CardSkeleton height={4} />
        <CardSkeleton height={10} />
        <CardSkeleton height={6} />
      </Page>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Page keyboardAware>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(query.error, {
            api: 'wealth/redemption/info',
            fallback: 'Check your connection and try again.',
          })}
          loading={query.isRefetching}
          title="Could not load withdrawal details"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  // Settled with nothing redeemable: a real answer, not a failure.
  if (!selected || maxAmount <= 0) {
    return (
      <Page keyboardAware>
        <FeedbackState
          actionLabel="Go home"
          description="Your redeemable funds will appear here once available."
          title="Nothing available to withdraw"
          onAction={() => router.replace(href(AppRoute.Home))}
        />
      </Page>
    );
  }

  return (
    <>
      <Page keyboardAware contentClassName="gap-6">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <View className="w-full items-center gap-1">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Available to withdraw
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            {formatRupees(maxAmount)}
          </Text>
          {selected.name ? (
            <Text
              className="mt-1 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
              numberOfLines={1}
            >
              {selected.name}
            </Text>
          ) : null}
        </View>

        <View className="w-full items-center gap-2">
          <Animated.View
            className="w-full flex-row items-center justify-center"
            style={amountShakeStyle}
          >
            {/*
              No leading utility: the size here is an inline style, and a class
              line height resolves against the *class* font size, not this one.
              The platform owns the line box so the ₹ stays on the field's
              baseline at every fitted size.
            */}
            <Text
              className="font-mulish-bold text-text-primary"
              style={{ fontSize: amountFontSize }}
            >
              ₹
            </Text>
            <TextInput
              accessibilityLabel="Withdrawal amount"
              // No fixed leading here: on an editable line a 100% line height
              // crops the digits, so the platform owns it.
              className="font-mulish-bold text-text-primary"
              keyboardType="number-pad"
              placeholder="0"
              selectTextOnFocus
              style={{
                fontSize: amountFontSize,
                padding: 0,
                width: amountFieldWidth,
              }}
              value={displayAmount}
              onChangeText={handleAmountChange}
            />
          </Animated.View>

          <InputErrorMessage className="text-center">
            {amountError}
          </InputErrorMessage>
        </View>

        {/* Only rendered when there is a genuine choice — with one redeemable
            fund a selector would be a control that cannot change anything. */}
        {funds.length > 1 ? (
          <View className="w-full gap-2">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              Withdraw from
            </Text>
            {funds.map((fund) => {
              const isSelected = fund.fundId === selected.fundId;
              return (
                <Pressable
                  key={fund.fundId}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  className={cn(
                    'w-full flex-row items-center justify-between gap-3 rounded-small-card border bg-bg-card p-4',
                    isSelected
                      ? 'border-brand-secondary'
                      : 'border-transparent',
                  )}
                  onPress={() => {
                    if (isSelected) return;
                    haptics.selection();
                    setDraft({ fundId: fund.fundId });
                    // A different fund has a different ceiling, so an amount
                    // typed against the old one must not carry over.
                    setAmountText('');
                  }}
                >
                  <Text
                    className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-primary"
                    numberOfLines={1}
                  >
                    {fund.name ?? fund.fundId}
                  </Text>
                  <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                    {formatRupees(fund.maxRedemptionAmount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <PageFooter>
          <Button
            size="lg"
            status="default"
            widthStyle="fill"
            onPress={goToConfirm}
          >
            Continue
          </Button>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

export default function WithdrawAmountScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="amount">
      <WithdrawAmountFlow />
    </ErrorBoundary>
  );
}
