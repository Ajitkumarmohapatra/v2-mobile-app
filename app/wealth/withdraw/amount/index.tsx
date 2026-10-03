import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useWealthOrdersQuery,
  useWithdrawableFoliosQuery,
  useWithdrawalPreviewQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { WithdrawableFolio } from '@/api/types/wealth';
import { FeedbackState, QueryRecoveryState } from '@/components/app/_shared';
import { WithdrawalSourceSummary } from '@/components/app/wealth/withdraw/investment-summary';
import { WithdrawalPayoutCard } from '@/components/app/wealth/withdraw/payout-card';
import { SectionCard } from '@/components/app/wealth/withdraw/section-card';
import {
  WithdrawLoadingPage,
  WithdrawPageHeader,
} from '@/components/app/wealth/withdraw/withdraw-page-states';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter } from '@/components/ui-v2/page';
import {
  useNavigateOnce,
  useRefetchOnRefocus,
  useScreenBack,
  useSubmitGuard,
} from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import {
  isQueryInitialLoading,
  isQueryUnavailable,
  refetchUnavailableQueries,
} from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  allocateWithdrawal,
  buildWithdrawalSources,
  sumRupees,
} from '@/lib/wealth/withdrawal';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_withdraw';
const AMOUNT_PATTERN = /^\d*(\.\d{0,2})?$/;

function getAmountError({
  amountText,
  withdrawalAmount,
  maxWithdrawalAmount,
  hasSelectedFolios,
  hasAllocation,
  selectedWithdrawableAmount,
}: {
  amountText: string;
  withdrawalAmount: number;
  maxWithdrawalAmount: number;
  hasSelectedFolios: boolean;
  hasAllocation: boolean;
  selectedWithdrawableAmount: number;
}): string | undefined {
  if (!amountText) return undefined;
  if (!Number.isFinite(withdrawalAmount) || withdrawalAmount <= 0) {
    return 'Enter an amount greater than ₹0.';
  }
  if (!AMOUNT_PATTERN.test(amountText)) {
    return 'Enter an amount with up to two decimal places.';
  }
  if (withdrawalAmount > maxWithdrawalAmount) {
    return `You can withdraw up to ${formatTransactionAmount(maxWithdrawalAmount)} from this investment.`;
  }
  if (!hasSelectedFolios) return 'Select at least one folio.';
  if (!hasAllocation) {
    return `Selected folios can release ${formatTransactionAmount(selectedWithdrawableAmount)}. Select more folios or reduce the amount.`;
  }
  return undefined;
}

function presetAmountsFor(maxWithdrawalAmount: number): number[] {
  const presets = maxWithdrawalAmount >= 2000 ? [1000, 2000, 5000] : [250, 500];
  return presets.filter((presetAmount) => presetAmount < maxWithdrawalAmount);
}

function folioAllocationLabel(
  folio: WithdrawableFolio,
  allocatedAmount: number | undefined,
): string {
  if (allocatedAmount === undefined) return 'Not allocated';
  return allocatedAmount === folio.withdrawableAmount
    ? 'Entire folio'
    : 'Part of this folio';
}

function FolioAllocationRow({
  folio,
  allocatedAmount,
  isSelected,
  onToggle,
}: {
  folio: WithdrawableFolio;
  allocatedAmount: number | undefined;
  isSelected: boolean;
  onToggle: (folioNumber: string, isSelected: boolean) => void;
}) {
  const availableLabel = `${formatTransactionAmount(folio.withdrawableAmount)} available`;
  const allocatedLabel =
    allocatedAmount === undefined
      ? '—'
      : formatTransactionAmount(allocatedAmount);
  return (
    <CheckboxInput
      checked={isSelected}
      accessibilityLabel={`Folio ${folio.folioNumber}, ${availableLabel}`}
      label={
        <View className="min-w-0 flex-1 flex-row items-start justify-between gap-3">
          <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-secondary-text text-text-primary">
            Folio {folio.folioNumber}
          </Text>
          <Text className="font-mulish-bold text-mobile-secondary-text text-text-primary">
            {allocatedLabel}
          </Text>
        </View>
      }
      description={`${availableLabel} · ${folioAllocationLabel(folio, allocatedAmount)}`}
      onCheckedChange={(isChecked) => onToggle(folio.folioNumber, isChecked)}
    />
  );
}

function WithdrawAmountFlow() {
  const foliosQuery = useWithdrawableFoliosQuery();
  const ordersQuery = useWealthOrdersQuery();
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const [amountText, setAmountText] = useState(() =>
    draft.amount ? String(draft.amount) : '',
  );
  const { navigateOnce } = useNavigateOnce();
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdraw));
  useRefetchOnRefocus(foliosQuery.refetch);

  const sources = useMemo(
    () =>
      buildWithdrawalSources(foliosQuery.data ?? [], ordersQuery.data?.data),
    [foliosQuery.data, ordersQuery.data],
  );
  const selectedSource =
    sources.find((source) => source.key === draft.sourceKey) ?? null;
  const previewQuery = useWithdrawalPreviewQuery(
    selectedSource?.investmentOrderId ?? null,
    { enabled: selectedSource !== null },
  );
  useRefetchOnRefocus(previewQuery.refetch, selectedSource !== null);

  const sourceFolios = selectedSource?.folios ?? [];
  const maxWithdrawalAmount = selectedSource?.withdrawableAmount ?? 0;
  const withdrawalAmount = Number(amountText);
  const defaultAllocation = selectedSource
    ? allocateWithdrawal(selectedSource, withdrawalAmount)
    : null;
  const selectedFolioNumbers =
    draft.folioNumbers ??
    defaultAllocation?.map((part) => part.folioNumber) ??
    sourceFolios.map((folio) => folio.folioNumber);
  const selectedFolios = sourceFolios.filter((folio) =>
    selectedFolioNumbers.includes(folio.folioNumber),
  );
  const selectedWithdrawableAmount = sumRupees(
    selectedFolios.map((folio) => folio.withdrawableAmount),
  );
  const allocation = selectedSource
    ? allocateWithdrawal(selectedSource, withdrawalAmount, selectedFolioNumbers)
    : null;
  const hasSelectedFolios = selectedFolioNumbers.length > 0;
  const amountError = getAmountError({
    amountText,
    withdrawalAmount,
    maxWithdrawalAmount,
    hasSelectedFolios,
    hasAllocation: allocation !== null,
    selectedWithdrawableAmount,
  });
  const canContinue =
    withdrawalAmount > 0 &&
    !amountError &&
    allocation !== null &&
    previewQuery.data !== undefined;
  const continueLabel = canContinue
    ? `Continue · ${formatTransactionAmount(withdrawalAmount)}`
    : 'Continue';

  useEffect(() => {
    const loadError = foliosQuery.error ?? previewQuery.error;
    if (!loadError) return;
    logApiError(loadError, {
      api: foliosQuery.error ? 'wealth/folios' : 'wealth/withdrawals/preview',
      flow: FLOW,
      screen: 'amount',
      action: 'load',
    });
  }, [foliosQuery.error, previewQuery.error]);

  const handleRetryPress = useSubmitGuard(async () => {
    try {
      await refetchUnavailableQueries([foliosQuery, ordersQuery, previewQuery]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/withdrawals/preview',
        flow: FLOW,
        screen: 'amount',
        action: 'retry',
      });
    }
  });

  const handleAmountChange = (text: string) => {
    setAmountText(text);
    const draftAmount = AMOUNT_PATTERN.test(text) ? Number(text) || null : null;
    setDraft({ amount: draftAmount });
  };

  const handlePresetAmountPress = (presetAmount: number) => {
    haptics.selection();
    const presetAllocation = selectedSource
      ? allocateWithdrawal(selectedSource, presetAmount)
      : null;
    setAmountText(String(presetAmount));
    setDraft({
      amount: presetAmount,
      folioNumbers: presetAllocation?.map((part) => part.folioNumber) ?? [],
    });
  };

  const handleWithdrawAllPress = () => {
    haptics.selection();
    setAmountText(String(maxWithdrawalAmount));
    setDraft({
      amount: maxWithdrawalAmount,
      folioNumbers: sourceFolios.map((folio) => folio.folioNumber),
    });
  };

  const handleFolioToggle = (folioNumber: string, isSelected: boolean) => {
    haptics.selection();
    const nextFolioNumbers = isSelected
      ? [...selectedFolioNumbers, folioNumber]
      : selectedFolioNumbers.filter(
          (selectedNumber) => selectedNumber !== folioNumber,
        );
    setDraft({ folioNumbers: nextFolioNumbers });
  };

  const handleContinuePress = () => {
    if (!canContinue) return;
    navigateOnce(() => {
      setDraft({
        amount: withdrawalAmount,
        folioNumbers: selectedFolioNumbers,
      });
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
        screen_is_overview: false,
        amount_is_maximum: withdrawalAmount === maxWithdrawalAmount,
      });
      router.push(href(AppRoute.WealthWithdrawConfirm));
    });
  };

  const header = (
    <WithdrawPageHeader
      faqPage={FAQPage.WITHDRAW_AMOUNT}
      pageName="Withdrawal amount"
      onBack={onBack}
    />
  );

  if (isQueryInitialLoading(foliosQuery)) {
    return <WithdrawLoadingPage header={header} />;
  }

  if (isQueryUnavailable(foliosQuery)) {
    return (
      <Page>
        {header}
        <QueryRecoveryState
          error={foliosQuery.error}
          retrying={foliosQuery.isRefetching}
          title="Could not load withdrawal details"
          onRetry={handleRetryPress}
        />
      </Page>
    );
  }

  if (!selectedSource) {
    return (
      <Page>
        {header}
        <FeedbackState
          actionLabel="Choose an investment"
          description="Choose an investment with funds available to withdraw."
          title="Withdrawal unavailable"
          onAction={onBack}
        />
      </Page>
    );
  }

  let payoutPreview: ReactNode = <CardSkeleton height={10} />;
  if (previewQuery.data) {
    payoutPreview = <WithdrawalPayoutCard preview={previewQuery.data} />;
  } else if (isQueryUnavailable(previewQuery)) {
    payoutPreview = (
      <QueryRecoveryState
        error={previewQuery.error}
        retrying={previewQuery.isRefetching}
        title="Could not load payout details"
        onRetry={handleRetryPress}
      />
    );
  }

  return (
    <Page contentClassName="gap-6">
      {header}
      <SectionCard>
        <TextInput
          accessibilityLabel="Withdrawal amount"
          label="How much do you need?"
          prefix="₹"
          inputMode="decimal"
          keyboardType="decimal-pad"
          maxLength={12}
          sanitize={null}
          format={null}
          validation="external"
          inputClassName="font-mulish-bold text-mobile-heading-2"
          value={amountText}
          error={amountError}
          onChangeText={handleAmountChange}
        />
        <View className="flex-row flex-wrap gap-2">
          {presetAmountsFor(maxWithdrawalAmount).map((presetAmount) => (
            <Button
              key={presetAmount}
              size="sm"
              variant={
                withdrawalAmount === presetAmount ? 'default' : 'outline'
              }
              onPress={() => handlePresetAmountPress(presetAmount)}
            >
              {formatTransactionAmount(presetAmount)}
            </Button>
          ))}
          <Button
            size="sm"
            variant={
              withdrawalAmount === maxWithdrawalAmount ? 'default' : 'outline'
            }
            onPress={handleWithdrawAllPress}
          >
            All · {formatTransactionAmount(maxWithdrawalAmount)}
          </Button>
        </View>
      </SectionCard>
      <SectionCard>
        <WithdrawalSourceSummary
          source={selectedSource}
          withdrawalAmount={allocation ? withdrawalAmount : 0}
          onChange={onBack}
        />
      </SectionCard>
      <SectionCard
        title="Withdraw from folios"
        titleAccessory={
          <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
            {selectedFolios.length} of {sourceFolios.length} selected
          </Text>
        }
        className="gap-4"
      >
        {sourceFolios.map((folio) => (
          <FolioAllocationRow
            key={folio.folioNumber}
            folio={folio}
            allocatedAmount={
              allocation?.find(
                (allocatedFolio) =>
                  allocatedFolio.folioNumber === folio.folioNumber,
              )?.amount
            }
            isSelected={selectedFolioNumbers.includes(folio.folioNumber)}
            onToggle={handleFolioToggle}
          />
        ))}
        {hasSelectedFolios ? null : (
          <InputErrorMessage>Select at least one folio.</InputErrorMessage>
        )}
      </SectionCard>
      {payoutPreview}
      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          status={canContinue ? 'default' : 'disabled'}
          onPress={handleContinuePress}
        >
          {continueLabel}
        </Button>
      </PageFooter>
    </Page>
  );
}

export default function WithdrawAmountScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="amount">
      <WithdrawAmountFlow />
    </ErrorBoundary>
  );
}
