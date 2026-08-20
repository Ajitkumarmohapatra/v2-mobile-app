import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { TransactionDetailRows } from '@/components/app/wealth/transactions/detail/transaction-detail-rows';
import { TransactionFundCard } from '@/components/app/wealth/transactions/detail/transaction-fund-card';
import { TransactionNoteBanner } from '@/components/app/wealth/transactions/detail/transaction-note-banner';
import { TransactionSectionCard } from '@/components/app/wealth/transactions/detail/transaction-section-card';
import { TransactionStatusHero } from '@/components/app/wealth/transactions/detail/transaction-status-hero';
import { TransactionTimeline } from '@/components/app/wealth/transactions/detail/transaction-timeline';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { useTransactionDetail } from '@/hooks/wealth/transactions/useTransactionDetail';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { activityTransactionsRoute, parseReturnToParam } from '@/lib/routes';
import { DISTRIBUTOR_FOOTER_LINE } from '@/lib/wealth/distributor';
import { useLocalSearchParams } from 'expo-router';
import { CalendarDays, FileText } from 'lucide-react-native';
import { useCallback, useEffect } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_transaction_details';
const API = 'wealth/transactions/detail';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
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

/** App screen — Transaction details. Thin: the view model is in the hook. */
export default function TransactionDetailScreen() {
  const params = useLocalSearchParams<{
    transactionId?: string | string[];
    returnTo?: string | string[];
  }>();
  const transactionId = firstParam(params.transactionId);

  // Back lands on the Activity list unless the opener named somewhere else —
  // the screen is reachable from a deep link with no history to pop.
  const { onBack } = useScreenBack(
    parseReturnToParam(params.returnTo) ?? activityTransactionsRoute(),
  );

  const { view, isLoading, isError, error, isRefetching, refetch } =
    useTransactionDetail(transactionId);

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
  }, [refetch, transactionId]);
  const retry = useSubmitGuard(runRetry);

  const onCopied = useCallback(
    (field: string) => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTION_DETAIL_COPIED, {
        field,
        transaction_id: transactionId,
      });
    },
    [transactionId],
  );

  // A 404 is a verdict, not a blip: the id names no transaction on this
  // account, and offering Retry would only repeat the same answer.
  const notFound = !transactionId || getErrorStatus(error) === 404;

  return (
    <Page contentClassName="gap-4 pb-8">
      <PageHeader
        faqPage={FAQPage.TRANSACTION_DETAILS}
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName="Transaction details"
      />

      {isLoading ? (
        <DetailSkeleton />
      ) : isError || !view ? (
        <View className="flex-1 justify-center">
          <FeedbackState
            actionLabel={notFound ? undefined : 'Retry'}
            description={
              notFound
                ? 'This transaction is no longer available on your account.'
                : errorCopy(error, {
                    api: API,
                    fallback: 'Check your connection and try again.',
                  })
            }
            loading={isRefetching}
            title={
              notFound
                ? 'Transaction unavailable'
                : 'Could not load this transaction'
            }
            tone={notFound ? 'neutral' : 'error'}
            onAction={notFound ? undefined : () => void retry()}
          />
        </View>
      ) : (
        <>
          <TransactionStatusHero
            amount={view.amount}
            headline={view.detail.headline}
            statusLabel={view.statusLabel}
            tone={view.tone}
          />

          {view.detail.actionBody ? (
            <TransactionNoteBanner
              body={view.detail.actionBody}
              title={view.detail.actionTitle}
            />
          ) : null}

          <TransactionFundCard
            fundName={view.detail.fundName}
            kindLabel={view.kindLabel}
            tags={view.fundTags}
          />

          {view.detail.timeline.length ? (
            <TransactionSectionCard
              icon={CalendarDays}
              title="Order status"
              value="order-status"
            >
              <TransactionTimeline steps={view.detail.timeline} />
            </TransactionSectionCard>
          ) : null}

          <TransactionSectionCard
            icon={FileText}
            title="Details"
            value="details"
          >
            <TransactionDetailRows onCopied={onCopied} rows={view.rows} />
          </TransactionSectionCard>

          <Text className="w-full pt-2 text-center font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
            {DISTRIBUTOR_FOOTER_LINE}
          </Text>
        </>
      )}
    </Page>
  );
}
