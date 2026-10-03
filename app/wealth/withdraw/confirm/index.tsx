import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  usePlaceWithdrawalMutation,
  useWealthOrdersQuery,
  useWithdrawableFoliosQuery,
  useWithdrawalPreviewQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  WithdrawalFolioAmount,
  WithdrawalPreview,
} from '@/api/types/wealth';
import { FeedbackState, QueryRecoveryState } from '@/components/app/_shared';
import { LabelValueRow } from '@/components/app/wealth/withdraw/label-value-row';
import { SectionCard } from '@/components/app/wealth/withdraw/section-card';
import {
  actionButtonStatus,
  WithdrawLoadingPage,
  WithdrawPageHeader,
} from '@/components/app/wealth/withdraw/withdraw-page-states';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter } from '@/components/ui-v2/page';
import { useNavigateOnce, useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { isQueryInitialLoading, isQueryUnavailable } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { formatWealthDate } from '@/lib/wealth/next-payment-date';
import {
  formatPaidFrom,
  formatTransactionAmount,
} from '@/lib/wealth/transaction-display';
import {
  allocateWithdrawal,
  buildWithdrawalSources,
  isWithdrawalAmountRejected,
  placeWithdrawalErrorCopy,
  type WithdrawalSource,
} from '@/lib/wealth/withdrawal';
import {
  canResumePlacedWithdrawal,
  useWealthRedemptionFlowStore,
} from '@/store/wealth';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_withdraw';

interface ConfirmationRow {
  label: string;
  value: string;
}

interface SelectionProblem {
  title: string;
  description: string;
  actionLabel: string;
}

function formatPreviewDate(date: string): string {
  return formatWealthDate(date) ?? date;
}

function selectionRows({
  withdrawalAmount,
  selectedSource,
  allocation,
  isResumingRequest,
}: {
  withdrawalAmount: number;
  selectedSource: WithdrawalSource | null;
  allocation: WithdrawalFolioAmount[] | null;
  isResumingRequest: boolean;
}): ConfirmationRow[] {
  const rows: ConfirmationRow[] = [
    {
      label: 'Withdrawal amount',
      value: formatTransactionAmount(withdrawalAmount),
    },
  ];
  if (selectedSource) {
    rows.push({ label: 'From', value: selectedSource.label });
  }
  for (const part of allocation ?? []) {
    rows.push({
      label: `Folio ${part.folioNumber}`,
      value: formatTransactionAmount(part.amount),
    });
  }
  if (selectedSource && allocation && !isResumingRequest) {
    const remainingAmount =
      Math.round((selectedSource.withdrawableAmount - withdrawalAmount) * 100) /
      100;
    rows.push({
      label: 'Remaining after this',
      value: formatTransactionAmount(remainingAmount),
    });
  }
  return rows;
}

function payoutRows(preview: WithdrawalPreview): ConfirmationRow[] {
  const soldAt = preview.tradesToday
    ? "Today's price"
    : `Price of ${formatPreviewDate(preview.tradeDate)}`;
  const rows: ConfirmationRow[] = [
    { label: 'Sold at', value: soldAt },
    {
      label: 'Usually paid out by',
      value: formatPreviewDate(preview.usuallyPaidOutBy),
    },
    { label: 'Latest expected', value: formatPreviewDate(preview.latestBy) },
  ];
  const payoutBankLabel = formatPaidFrom(
    preview.payoutBank?.bankName,
    preview.payoutBank?.accountLast4,
  );
  if (payoutBankLabel) {
    rows.push({ label: 'Credited to', value: payoutBankLabel });
  }
  return rows;
}

function getSelectionProblem({
  selectedSource,
  withdrawalAmount,
  hasAllocation,
}: {
  selectedSource: WithdrawalSource | null;
  withdrawalAmount: number;
  hasAllocation: boolean;
}): SelectionProblem | null {
  if (!selectedSource) {
    return {
      title: 'Withdrawal unavailable',
      description: 'This investment no longer has anything to withdraw.',
      actionLabel: 'Choose another investment',
    };
  }
  if (withdrawalAmount > selectedSource.withdrawableAmount) {
    return {
      title: 'Amount no longer available',
      description: `You can now withdraw up to ${formatTransactionAmount(selectedSource.withdrawableAmount)} from this investment.`,
      actionLabel: 'Change amount',
    };
  }
  if (!hasAllocation) {
    return {
      title: 'Withdrawal selection changed',
      description:
        'Your selected folios cannot release this amount. Choose the folios again.',
      actionLabel: 'Check amount and folios',
    };
  }
  return null;
}

function matchesReviewedAllocation(
  latestAllocation: WithdrawalFolioAmount[],
  reviewedAllocation: WithdrawalFolioAmount[] | null,
): boolean {
  return latestAllocation.every((latestPart) =>
    (reviewedAllocation ?? []).some(
      (reviewedPart) =>
        reviewedPart.folioNumber === latestPart.folioNumber &&
        reviewedPart.amount === latestPart.amount,
    ),
  );
}

function ConfirmationRows({ rows }: { rows: ConfirmationRow[] }) {
  return (
    <SectionCard className="gap-4">
      {rows.map((row, index) => (
        <View key={row.label} className="w-full gap-4">
          <LabelValueRow
            label={row.label}
            value={row.value}
            labelClassName="flex-none leading-[150%]"
            valueClassName="min-w-0 shrink leading-[150%]"
            valueNumberOfLines={2}
          />
          {index < rows.length - 1 ? (
            <View className="h-px w-full bg-border-subtle" />
          ) : null}
        </View>
      ))}
    </SectionCard>
  );
}

function WithdrawConfirmFlow() {
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const recordPlacedWithdrawal = useWealthRedemptionFlowStore(
    (state) => state.recordPlacedWithdrawal,
  );
  const foliosQuery = useWithdrawableFoliosQuery();
  const ordersQuery = useWealthOrdersQuery();
  const placeWithdrawal = usePlaceWithdrawalMutation();
  const [submissionError, setSubmissionError] = useState<string>();
  const [isValidatingBalance, setIsValidatingBalance] = useState(false);
  const { isNavigating, navigateOnce } = useNavigateOnce();
  const isSubmitting = isValidatingBalance || placeWithdrawal.isPending;
  const { onBack } = useScreenBack(
    isSubmitting ? null : href(AppRoute.WealthWithdrawAmount),
  );

  const sourceKey = draft.sourceKey?.trim() ?? '';
  const withdrawalAmount = draft.amount ?? 0;
  const folioNumbers = draft.folioNumbers ?? [];
  const isResumingRequest = canResumePlacedWithdrawal(
    draft,
    sourceKey,
    withdrawalAmount,
    folioNumbers,
  );

  const sources = useMemo(
    () =>
      buildWithdrawalSources(foliosQuery.data ?? [], ordersQuery.data?.data),
    [ordersQuery.data, foliosQuery.data],
  );
  const selectedSource =
    sources.find((source) => source.key === sourceKey) ?? null;
  const previewQuery = useWithdrawalPreviewQuery(
    selectedSource?.investmentOrderId ?? null,
    { enabled: selectedSource !== null },
  );

  const freshAllocation = selectedSource
    ? allocateWithdrawal(selectedSource, withdrawalAmount, folioNumbers)
    : null;
  const allocation = isResumingRequest ? draft.requestFolios : freshAllocation;
  const hasBalanceError = foliosQuery.isError;
  const isPreviewUnavailable = isQueryUnavailable(previewQuery);
  const isPreviewLoading =
    previewQuery.data === undefined &&
    !isPreviewUnavailable &&
    !isResumingRequest;
  const isReadyToPlace =
    allocation !== null && !hasBalanceError && previewQuery.data !== undefined;
  const canSubmit =
    sourceKey !== '' &&
    withdrawalAmount > 0 &&
    (isResumingRequest || isReadyToPlace) &&
    !isSubmitting;
  const rows = [
    ...selectionRows({
      withdrawalAmount,
      selectedSource,
      allocation,
      isResumingRequest,
    }),
    ...(previewQuery.data ? payoutRows(previewQuery.data) : []),
  ];

  useEffect(() => {
    if (!previewQuery.error) return;
    logApiError(previewQuery.error, {
      api: 'wealth/withdrawals/preview',
      flow: FLOW,
      screen: 'confirm',
      action: 'load',
    });
  }, [previewQuery.error]);

  const goToAmountScreen = () => {
    router.replace(href(AppRoute.WealthWithdrawAmount));
  };

  const goToOtpScreen = () => {
    navigateOnce(() => router.push(href(AppRoute.WealthWithdrawConsent)));
  };

  const showSubmissionError = (message: string) => {
    setSubmissionError(message);
    haptics.error();
  };

  const fetchLatestSource = async (): Promise<WithdrawalSource | null> => {
    const refreshedFolios = await foliosQuery.refetch({ throwOnError: true });
    const latestSources = buildWithdrawalSources(
      refreshedFolios.data ?? [],
      ordersQuery.data?.data,
    );
    return latestSources.find((source) => source.key === sourceKey) ?? null;
  };

  const validateAndPlaceWithdrawal = async () => {
    let latestSource: WithdrawalSource | null;
    try {
      latestSource = await fetchLatestSource();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/folios',
        flow: FLOW,
        screen: 'confirm',
        action: 'revalidate_before_place',
      });
      showSubmissionError(
        "Couldn't check the latest balance. Please try again.",
      );
      return;
    }

    const latestWithdrawableAmount = latestSource?.withdrawableAmount ?? 0;
    const latestAllocation = latestSource
      ? allocateWithdrawal(latestSource, withdrawalAmount, folioNumbers)
      : null;
    if (
      !latestSource ||
      !latestAllocation ||
      !matchesReviewedAllocation(latestAllocation, allocation)
    ) {
      showSubmissionError(
        latestWithdrawableAmount > 0
          ? 'Your selected folio balances changed. Go back to check the amount and folios.'
          : 'This investment no longer has anything to withdraw.',
      );
      return;
    }

    const isMaximumAmount = withdrawalAmount === latestWithdrawableAmount;
    haptics.confirm();
    try {
      const placedWithdrawal = await placeWithdrawal.mutateAsync({
        investmentOrderId: latestSource.investmentOrderId,
        folios: latestAllocation,
      });
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
        screen_is_overview: false,
        amount_is_maximum: isMaximumAmount,
      });
      recordPlacedWithdrawal({
        withdrawalId: placedWithdrawal.withdrawalId,
        requestId: placedWithdrawal.requestId,
        sourceKey,
        amount: withdrawalAmount,
        folios: latestAllocation,
      });
      goToOtpScreen();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/withdrawals',
        flow: FLOW,
        screen: 'confirm',
        action: 'place',
        safePayload: {
          amount_is_maximum: isMaximumAmount,
          folio_count: latestAllocation.length,
        },
      });
      if (isWithdrawalAmountRejected(error)) void foliosQuery.refetch();
      showSubmissionError(placeWithdrawalErrorCopy(error));
    }
  };

  const submitWithdrawal = async () => {
    if (!canSubmit || isNavigating()) return;
    setSubmissionError(undefined);

    if (isResumingRequest) {
      haptics.confirm();
      goToOtpScreen();
      return;
    }

    setIsValidatingBalance(true);
    try {
      await validateAndPlaceWithdrawal();
    } finally {
      setIsValidatingBalance(false);
    }
  };

  const handleSubmitPress = useSubmitGuard(submitWithdrawal);

  const handleBalanceRetryPress = async () => {
    await foliosQuery.refetch();
  };

  const handlePreviewRetryPress = async () => {
    await previewQuery.refetch();
  };

  const header = (
    <WithdrawPageHeader
      faqPage={FAQPage.WITHDRAW_CONFIRM}
      pageName="Confirm withdrawal"
      onBack={onBack}
    />
  );

  if (!sourceKey || withdrawalAmount <= 0) {
    return (
      <Page>
        {header}
        <FeedbackState
          actionLabel="Enter an amount"
          description="Choose how much you want to withdraw first."
          title="Withdrawal not set up"
          onAction={goToAmountScreen}
        />
      </Page>
    );
  }

  if (!isResumingRequest && isQueryInitialLoading(foliosQuery)) {
    return <WithdrawLoadingPage header={header} skeletonHeights={[5, 12]} />;
  }

  if (
    !isResumingRequest &&
    (hasBalanceError || foliosQuery.data === undefined)
  ) {
    return (
      <Page contentClassName="justify-center">
        {header}
        <QueryRecoveryState
          error={foliosQuery.error}
          retrying={foliosQuery.isRefetching}
          title="Couldn't verify this withdrawal"
          onRetry={handleBalanceRetryPress}
        />
      </Page>
    );
  }

  const selectionProblem = isResumingRequest
    ? null
    : getSelectionProblem({
        selectedSource,
        withdrawalAmount,
        hasAllocation: allocation !== null,
      });
  if (selectionProblem) {
    return (
      <Page contentClassName={selectedSource ? undefined : 'justify-center'}>
        {header}
        <FeedbackState
          actionLabel={selectionProblem.actionLabel}
          description={selectionProblem.description}
          title={selectionProblem.title}
          onAction={goToAmountScreen}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      {header}

      <View className="w-full items-center gap-2">
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          You are withdrawing
        </Text>
        <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-primary">
          {formatTransactionAmount(withdrawalAmount)}
        </Text>
      </View>

      {isPreviewUnavailable ? (
        <QueryRecoveryState
          error={previewQuery.error}
          retrying={previewQuery.isRefetching}
          title="Could not load payout details"
          onRetry={handlePreviewRetryPress}
        />
      ) : null}
      {isPreviewLoading ? <CardSkeleton height={8} /> : null}

      <ConfirmationRows rows={rows} />

      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        We will send an OTP to your registered mobile number to confirm this
        withdrawal. Units are redeemed at the applicable NAV, so the final
        credited amount is confirmed by your fund house.
      </Text>

      {submissionError ? (
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
          {submissionError}
        </Text>
      ) : null}

      <PageFooter>
        <Button
          size="lg"
          status={actionButtonStatus(isSubmitting, canSubmit)}
          widthStyle="fill"
          onPress={() => void handleSubmitPress()}
        >
          {isResumingRequest
            ? 'Continue to OTP'
            : `Withdraw ${formatTransactionAmount(withdrawalAmount)}`}
        </Button>
      </PageFooter>
    </Page>
  );
}

export default function WithdrawConfirmScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="confirm">
      <WithdrawConfirmFlow />
    </ErrorBoundary>
  );
}
