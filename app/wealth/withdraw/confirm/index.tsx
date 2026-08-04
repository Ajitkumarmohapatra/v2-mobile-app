import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  useRedemptionInfoQuery,
  useTriggerRedemptionMutation,
} from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { formatRupees } from '@/lib/utils';
import {
  isRedemptionRequestCurrent,
  useWealthRedemptionFlowStore,
} from '@/store/wealth';

const FLOW = 'wealth_withdraw';
const TRIGGER_FAILED_COPY = "Couldn't start this withdrawal. Please try again.";
/**
 * Core-server rejects a second redemption for a fund whose previous one is
 * already SUBMITTED (`purgeStaleRedemptionsOrReject`). Retrying cannot clear
 * that, so the copy says what is actually true and stops offering a retry.
 */
const ALREADY_PROCESSING_COPY =
  'A withdrawal from this fund is already being processed. You can start another once it completes.';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between gap-3">
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text
        className="min-w-0 shrink font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

function WithdrawConfirmFlow() {
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const query = useRedemptionInfoQuery();
  const fundsQuery = useFundsQuery();
  const trigger = useTriggerRedemptionMutation();
  const [helpVisible, setHelpVisible] = useState(false);
  const [error, setError] = useState<string>();
  const [blocked, setBlocked] = useState(false);
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdrawAmount));

  const fundId = draft.fundId?.trim() ?? '';
  const amount = draft.amount ?? 0;

  const info = query.data?.find((item) => item.fundId === fundId);
  const maxAmount = Math.max(0, Number(info?.maxRedemptionAmount) || 0);
  const fundName = useMemo(() => {
    const fund = fundsQuery.data?.find((item) => item.fundId === fundId);
    return fund?.schemeName?.trim() || fund?.fundName?.trim() || null;
  }, [fundId, fundsQuery.data]);

  /**
   * Every row below is a real figure or it is absent.
   *
   * `GET /wealth/redemption/info` returns `{fundId, maxRedemptionAmount}` and
   * nothing else — no charges, no credit amount, no settlement date, and there
   * is no endpoint exposing the payout bank. Those rows are therefore not
   * rendered at all rather than filled with plausible numbers.
   */
  const rows = useMemo(() => {
    const list: { label: string; value: string }[] = [
      { label: 'Withdrawal amount', value: formatRupees(amount) },
    ];
    if (fundName) list.push({ label: 'From', value: fundName });
    if (maxAmount > 0) {
      list.push({
        label: 'Remaining after this',
        value: formatRupees(Math.max(0, maxAmount - amount)),
      });
    }
    return list;
  }, [amount, fundName, maxAmount]);

  const runSubmit = useCallback(async () => {
    if (!fundId || amount <= 0) return;
    setError(undefined);
    haptics.confirm();

    // Resume, not a re-request: this exact fund and amount already has a live
    // request, so its OTP is still the valid one. Re-triggering would send a
    // second OTP and supersede the orders behind the first.
    if (isRedemptionRequestCurrent(draft, fundId, amount)) {
      router.push(href(AppRoute.WealthWithdrawConsent));
      return;
    }

    try {
      const response = await trigger.mutateAsync({ fundId, amount });
      if (!response.success || !response.requestId?.trim()) {
        throw new Error(
          response.reason ?? 'Redemption request was not accepted',
        );
      }
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
        screen_is_overview: false,
        amount_is_maximum: amount === maxAmount,
      });
      // Stamped with what it was issued for, so a later edit cannot reuse it.
      setDraft({
        requestId: response.requestId,
        requestFundId: fundId,
        requestAmount: amount,
      });
      router.push(href(AppRoute.WealthWithdrawConsent));
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/redemptions/consent/trigger',
        flow: FLOW,
        screen: 'confirm',
        action: 'trigger_otp',
        safePayload: { amount_is_maximum: amount === maxAmount },
      });
      if (getErrorStatus(cause) === 409) {
        setBlocked(true);
        setError(ALREADY_PROCESSING_COPY);
        haptics.error();
        return;
      }
      setError(
        errorCopy(cause, {
          api: 'wealth/redemptions/consent/trigger',
          fallback: TRIGGER_FAILED_COPY,
        }),
      );
      haptics.error();
    }
  }, [amount, draft, fundId, maxAmount, setDraft, trigger]);

  // Ref latch, not `isPending`: React Query flips that on a re-render, so a
  // double tap could otherwise raise two redemption requests.
  const submit = useSubmitGuard(runSubmit);

  // Entered without a fund or an amount — the amount step owns both.
  if (!fundId || amount <= 0) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Enter an amount"
          description="Choose how much you want to withdraw first."
          title="Withdrawal not set up"
          onAction={() => router.replace(href(AppRoute.WealthWithdrawAmount))}
        />
      </Page>
    );
  }

  // The redeemable amount moved under the user between the two screens.
  if (query.data && maxAmount > 0 && amount > maxAmount) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Change amount"
          description={`You can now withdraw up to ${formatRupees(maxAmount)} from this fund.`}
          title="Amount no longer available"
          onAction={() => router.replace(href(AppRoute.WealthWithdrawAmount))}
        />
      </Page>
    );
  }

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          pageName="Confirm withdrawal"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <View className="w-full items-center gap-2">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            You are withdrawing
          </Text>
          <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-primary">
            {formatRupees(amount)}
          </Text>
        </View>

        <View className="w-full gap-4 rounded-small-card bg-bg-card p-4">
          {rows.map((row, index) => (
            <View key={row.label} className="w-full gap-4">
              <DetailRow label={row.label} value={row.value} />
              {index < rows.length - 1 ? (
                <View className="h-px w-full bg-border-subtle" />
              ) : null}
            </View>
          ))}
        </View>

        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          We will send an OTP to your registered mobile number to confirm this
          withdrawal. Units are redeemed at the applicable NAV, so the final
          credited amount is confirmed by your fund house.
        </Text>

        {error ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
            {error}
          </Text>
        ) : null}

        <PageFooter>
          {blocked ? (
            <Button
              size="lg"
              widthStyle="fill"
              onPress={() => router.replace(href(AppRoute.Home))}
            >
              Go to home
            </Button>
          ) : (
            <Button
              size="lg"
              status={trigger.isPending ? 'loading' : 'default'}
              widthStyle="fill"
              onPress={() => void submit()}
            >
              {`Withdraw ${formatRupees(amount)}`}
            </Button>
          )}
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

export default function WithdrawConfirmScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="confirm">
      <WithdrawConfirmFlow />
    </ErrorBoundary>
  );
}
