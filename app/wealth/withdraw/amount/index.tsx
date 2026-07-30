import { router } from 'expo-router';
import { Info } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useRedemptionInfoQuery,
  useTriggerRedemptionMutation,
} from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { SelectedFundCard } from '@/components/app/home/withdraw/selected-fund-card';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import {
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_FOLIOS,
  type WithdrawFolio,
} from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { formatRupees, parseRupees } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

const FLOW = 'wealth_withdraw';

function WithdrawAmountFlow() {
  const query = useRedemptionInfoQuery();
  const trigger = useTriggerRedemptionMutation();
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const [helpVisible, setHelpVisible] = useState(false);
  // Back changes which fund is being redeemed, so it lands on the picker —
  // the same place the "fund not selected" state sends people.
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdrawFolioSelect));
  const selectedInfo = query.data?.find((item) => item.fundId === draft.fundId);
  const maxAmount = Math.max(0, Number(selectedInfo?.maxRedemptionAmount) || 0);
  const [amountText, setAmountText] = useState(() =>
    draft.amount ? Math.round(draft.amount).toLocaleString('en-IN') : '25,000',
  );
  const [submitError, setSubmitError] = useState<string>();
  const amount = parseRupees(amountText);
  const amountError =
    maxAmount <= 0
      ? 'No amount is currently available to withdraw.'
      : amount <= 0
        ? 'Enter an amount greater than ₹0.'
        : maxAmount > 0 && amount > maxAmount
          ? `You can withdraw up to ${formatRupees(maxAmount)}.`
          : undefined;

  const selectedFolio = useMemo<WithdrawFolio>(() => {
    const mock = WITHDRAW_FOLIOS[0];
    return {
      id: draft.fundId ?? 'selected-fund',
      folioNumber: mock?.folioNumber ?? '23137709',
      fundName: mock?.fundName ?? 'SnapGrowth Fund Basket',
      amount: formatRupees(maxAmount),
      returns: mock?.returns ?? '₹350 (+2.33)',
    };
  }, [draft.fundId, maxAmount]);

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/redemption/info',
      flow: FLOW,
      screen: 'amount',
      action: 'load',
    });
  }, [query.error]);

  const runRetry = useCallback(async () => {
    try {
      await query.refetch({ throwOnError: true });
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemption/info',
        flow: FLOW,
        screen: 'amount',
        action: 'retry',
      });
    }
  }, [query]);
  const retry = useSubmitGuard(runRetry);

  const runSubmit = useCallback(async () => {
    if (!draft.fundId || amountError || amount <= 0) return;
    setSubmitError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
      screen_is_overview: false,
      amount_is_maximum: amount === maxAmount,
    });
    try {
      const response = await trigger.mutateAsync({
        fundId: draft.fundId,
        amount,
      });
      if (!response.success || !response.requestId?.trim()) {
        throw new Error('Redemption OTP request was not accepted');
      }
      setDraft({ amount, requestId: response.requestId });
      router.push(href(AppRoute.WealthWithdrawConsent));
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemptions/consent/trigger',
        flow: FLOW,
        screen: 'amount',
        action: 'trigger_otp',
        safePayload: { amount_is_maximum: amount === maxAmount },
      });
      setSubmitError(
        errorCopy(error, {
          api: 'wealth/redemptions/consent/trigger',
          fallback: "Couldn't start this withdrawal. Please try again.",
        }),
      );
    }
  }, [amount, amountError, draft.fundId, maxAmount, setDraft, trigger]);
  const submit = useSubmitGuard(runSubmit);

  if (!draft.fundId) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Select a fund"
          description="Choose the fund you want to withdraw from first."
          title="Fund not selected"
          onAction={() =>
            router.replace(href(AppRoute.WealthWithdrawFolioSelect))
          }
        />
      </Page>
    );
  }

  if (query.isLoading && !query.data) {
    return (
      <Page>
        <FeedbackState title="Loading withdrawal details" />
      </Page>
    );
  }

  if ((query.isError && !query.data) || !selectedInfo) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(query.error, {
            api: 'wealth/redemption/info',
            fallback: 'Check your connection and try again.',
          })}
          loading={query.isRefetching}
          title="Could not load this fund"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  const handleAmountChange = (text: string): void => {
    setSubmitError(undefined);
    const parsed = parseRupees(text);
    setAmountText(parsed ? parsed.toLocaleString('en-IN') : '');
  };

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <View className="w-full overflow-hidden rounded-small-card bg-bg-card px-space-12 py-space-16">
          <View className="w-full gap-space-8">
            <View className="w-full flex-row items-center justify-between">
              <Text className="font-helvetica-bold text-[12px] leading-[100%] text-text-primary">
                Enter withdrawal amt.
              </Text>
              <View className="flex-row items-center gap-0.5">
                <Text className="font-helvetica text-[12px] leading-[100%] text-text-secondary">
                  Selected amount:
                </Text>
                <Text className="font-mono-bold text-[12px] leading-[100%] text-text-highlighted-text">
                  {formatRupees(maxAmount)}
                </Text>
              </View>
            </View>

            <TextInput
              error={amountError ?? submitError}
              keyboardType="number-pad"
              placeholder="0"
              prefix={
                <Text className="font-mono text-[16px] leading-[100%] text-text-primary">
                  ₹
                </Text>
              }
              prefixPosition="inside"
              value={amountText}
              onChangeText={handleAmountChange}
            />
          </View>

          <View className="my-space-16 h-px w-full bg-border-subtle" />
          <View className="w-full gap-space-16">
            <View className="w-full flex-row items-center justify-between">
              <Text className="font-helvetica text-[14px] leading-[100%] text-text-secondary">
                Withdrawal amount
              </Text>
              <Text className="font-mono-bold text-[14px] leading-[100%] text-text-primary">
                {formatRupees(amount)}
              </Text>
            </View>
            <View className="w-full flex-row items-center justify-between">
              <View className="flex-row items-center gap-space-8">
                <Text className="font-helvetica text-[14px] leading-[100%] text-text-secondary">
                  Exit load
                </Text>
                <NativeWindLucideIcon
                  className="text-text-secondary"
                  icon={Info}
                  size={16}
                />
              </View>
              <Text className="font-mono-bold text-[14px] leading-[100%] text-text-primary">
                ₹0
              </Text>
            </View>
          </View>
        </View>

        <View className="w-full gap-space-8">
          <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
            Selected funds
          </Text>
          <SelectedFundCard
            folio={selectedFolio}
            deduction={Math.min(amount, maxAmount)}
          />
        </View>

        <PageFooter>
          <Button
            status={
              amountError || trigger.isPending
                ? trigger.isPending
                  ? 'loading'
                  : 'disabled'
                : 'default'
            }
            size="lg"
            widthStyle="fill"
            onPress={() => void submit()}
          >
            {`Withdraw ${formatRupees(amount)}`}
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
