import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { WealthTransactionDetail } from '@/api/types/wealth';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { TransactionDetailRows } from '@/components/app/wealth/transactions/detail/transaction-detail-rows';
import { TransactionFundCard } from '@/components/app/wealth/transactions/detail/transaction-fund-card';
import { TransactionSectionCard } from '@/components/app/wealth/transactions/detail/transaction-section-card';
import { TransactionStatusHero } from '@/components/app/wealth/transactions/detail/transaction-status-hero';
import { TransactionTimelineCard } from '@/components/app/wealth/transactions/detail/transaction-timeline-card';
import { WithdrawalTransactionDetails } from '@/components/app/wealth/transactions/detail/withdrawal-transaction-details';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useNavigateOnce, useScreenBack, useSubmitGuard } from '@/hooks/shared';
import {
  useTransactionDetail,
  type TransactionDetailView,
} from '@/hooks/wealth/transactions/useTransactionDetail';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import {
  AppRoute,
  historyRoute,
  href,
  parseReturnToParam,
  sipDetailsRoute,
  transactionDetailsRoute,
} from '@/lib/routes';
import { openSupportWhatsApp } from '@/lib/support';
import { DISTRIBUTOR_FOOTER_LINE } from '@/lib/wealth/distributor';
import { isWithdrawal } from '@/lib/wealth/transaction-display';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router, useLocalSearchParams } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useCallback, useEffect, type ReactNode } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_transaction_details';
const API = 'wealth/transactions/detail';
const WITHDRAWAL_REFRESH_ERROR =
  'Could not refresh this withdrawal. Showing the last available status.';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function supportReferenceId(
  detail: WealthTransactionDetail | undefined,
  transactionId: string,
): string | null {
  if (!detail) return null;
  if (isWithdrawal(detail.type)) {
    return detail.withdrawalId ?? detail.redemptionOrderId ?? transactionId;
  }
  return detail.investmentOrderId ?? detail.redemptionOrderId ?? null;
}

function DetailSkeleton() {
  return (
    <View className="w-full items-center gap-4">
      <CardSkeleton height={8} radius={4} width="fixed" widthRem={8} />
      <CardSkeleton height={3} radius={0.5} width="fixed" widthRem={12} />
      <CardSkeleton height={4} radius={0.75} />
      <CardSkeleton height={12} radius={0.75} />
      <CardSkeleton height={14} radius={0.75} />
    </View>
  );
}

function InvestmentTransactionDetails({
  view,
  onOpenInvestment,
  onSupport,
  onCopied,
}: {
  view: TransactionDetailView;
  onOpenInvestment: (() => void) | undefined;
  onSupport: () => void;
  onCopied: (field: string) => void;
}) {
  return (
    <>
      <TransactionStatusHero
        amount={view.amount}
        statusLabel={view.statusLabel}
        tone={view.tone}
      />

      <TransactionFundCard
        alias={view.fundDisplayName}
        fundName={view.detail.fundName}
        kindLabel={view.kindLabel}
        tags={view.fundTags}
        onPress={onOpenInvestment}
      />

      <TransactionTimelineCard
        actionBody={view.actionBody}
        actionTitle={view.actionTitle}
        headline={view.headline}
        items={view.timeline}
        onSupport={onSupport}
      />

      <TransactionSectionCard icon={FileText} title="Details" value="details">
        <TransactionDetailRows onCopied={onCopied} rows={view.rows} />
      </TransactionSectionCard>
    </>
  );
}

/** App screen — Transaction details. Thin: the view model is in the hook. */
export default function TransactionDetailScreen() {
  const params = useLocalSearchParams<{
    transactionId?: string | string[];
    returnTo?: string | string[];
  }>();
  const transactionId = firstParam(params.transactionId);

  // Back lands on the History list unless the opener named somewhere else —
  // the screen is reachable from a deep link with no history to pop.
  const returnTo = parseReturnToParam(params.returnTo);
  const { onBack } = useScreenBack(returnTo ?? historyRoute());

  const { view, isLoading, isError, error, isRefetching, refetch } =
    useTransactionDetail(transactionId);
  const { navigateOnce } = useNavigateOnce();
  const isWithdrawalTransaction = isWithdrawal(view?.detail.type);

  useEffect(() => {
    if (!transactionId) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_OPENED, {
      transaction_id: transactionId,
    });
  }, [transactionId]);

  useEffect(() => {
    if (!error) return;
    logApiError(error, {
      api: API,
      flow: FLOW,
      screen: 'transaction_details',
      action: 'load',
    });
  }, [error]);

  const runRetry = useCallback(async () => {
    if (isRefetching) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_RETRY, {
      transaction_id: transactionId,
    });
    try {
      await refetch({ throwOnError: true });
    } catch (retryError) {
      logApiError(retryError, {
        api: API,
        flow: FLOW,
        screen: 'transaction_details',
        action: 'retry',
      });
    }
  }, [isRefetching, refetch, transactionId]);
  const handleRetryPress = useSubmitGuard(runRetry);

  const handleDetailCopied = useCallback(
    (field: string) => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_COPIED, {
        field,
        transaction_id: transactionId,
      });
    },
    [transactionId],
  );

  // The order this transaction was placed against. Absent on a redemption and
  // on any payload from before core-server published it, and the fund card is
  // then not a button.
  const investmentOrderId = view?.detail.investmentOrderId?.trim() || '';

  const handleOpenInvestmentPress = useCallback(() => {
    if (!investmentOrderId) return;
    navigateOnce(() => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_ORDER_OPENED, {
        transaction_id: transactionId,
        investment_order_id: investmentOrderId,
      });
      router.push(
        sipDetailsRoute(investmentOrderId, {
          returnTo: transactionDetailsRoute(transactionId, { returnTo }),
        }),
      );
    });
  }, [investmentOrderId, navigateOnce, returnTo, transactionId]);

  const handleNewWithdrawalPress = useCallback(() => {
    navigateOnce(() => {
      useWealthRedemptionFlowStore.getState().resetRedemptionFlow();
      router.push(href(AppRoute.WealthWithdraw));
    });
  }, [navigateOnce]);

  const status = view?.detail.status ?? null;
  const supportReference = supportReferenceId(view?.detail, transactionId);
  const handleSupportPress = useCallback(() => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_SUPPORT_OPENED, {
      transaction_id: transactionId,
      status,
    });
    openSupportWhatsApp({
      flow: FLOW,
      screen: 'transaction_details',
      reference: supportReference,
    });
  }, [status, supportReference, transactionId]);

  const isNotFound = !transactionId || getErrorStatus(error) === 404;
  const canShowLastKnownWithdrawal = isWithdrawalTransaction && !isNotFound;
  const shouldShowLoadError = !view || (isError && !canShowLastKnownWithdrawal);

  let content: ReactNode;
  if (isLoading) {
    content = <DetailSkeleton />;
  } else if (shouldShowLoadError) {
    content = (
      <View className="flex-1 justify-center">
        <FeedbackState
          actionLabel={isNotFound ? undefined : 'Retry'}
          description={
            isNotFound
              ? 'This transaction is no longer available on your account.'
              : errorCopy(error, {
                  api: API,
                  fallback: 'Check your connection and try again.',
                })
          }
          loading={isRefetching}
          title={
            isNotFound
              ? 'Transaction unavailable'
              : 'Could not load this transaction'
          }
          tone={isNotFound ? 'neutral' : 'error'}
          onAction={isNotFound ? undefined : () => void handleRetryPress()}
        />
      </View>
    );
  } else {
    content = (
      <>
        {isWithdrawalTransaction ? (
          <WithdrawalTransactionDetails
            view={view}
            isRefetching={isRefetching}
            refreshError={isError ? WITHDRAWAL_REFRESH_ERROR : null}
            onRefresh={() => void handleRetryPress()}
            onSupport={handleSupportPress}
            onCopied={handleDetailCopied}
            onNewWithdrawal={handleNewWithdrawalPress}
          />
        ) : (
          <InvestmentTransactionDetails
            view={view}
            onOpenInvestment={
              investmentOrderId ? handleOpenInvestmentPress : undefined
            }
            onSupport={handleSupportPress}
            onCopied={handleDetailCopied}
          />
        )}

        <Text className="w-full pt-2 text-center font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
          {DISTRIBUTOR_FOOTER_LINE}
        </Text>
      </>
    );
  }

  return (
    <Page contentClassName="gap-4 pb-8 pt-4">
      <PageHeader
        faqPage={
          isWithdrawalTransaction
            ? FAQPage.WITHDRAW_STATUS
            : FAQPage.TRANSACTION_DETAILS
        }
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName={
          isWithdrawalTransaction ? 'Withdrawal status' : 'Transaction details'
        }
      />

      {content}
    </Page>
  );
}
