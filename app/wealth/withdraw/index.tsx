import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
  useWithdrawableFoliosQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { FundDetailsResponse } from '@/api/types/wealth';
import { FeedbackState, QueryRecoveryState } from '@/components/app/_shared';
import { GrowStrip } from '@/components/app/home/grow-strip';
import { WithdrawalSourceOption } from '@/components/app/wealth/withdraw/investment-summary';
import { SectionCard } from '@/components/app/wealth/withdraw/section-card';
import {
  WithdrawLoadingPage,
  WithdrawPageHeader,
} from '@/components/app/wealth/withdraw/withdraw-page-states';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
import { RadioGroup, RadioGroupItem } from '@/components/ui-v2/radio-group';
import {
  useNavigateOnce,
  useRefetchOnRefocus,
  useScreenBack,
  useSubmitGuard,
} from '@/hooks/shared';
import { FAQPage, WITHDRAW_FAQ_ITEMS } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import {
  isQueryInitialLoading,
  isQueryUnavailable,
  refetchUnavailableQueries,
} from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, historyRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  orderDisplayName,
  ordersCarryFundAlias,
} from '@/lib/wealth/fund-display-name';
import { pendingTransitCopy } from '@/lib/wealth/grow-dashboard-model';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  buildInvestingSources,
  buildWithdrawalSources,
  sumRupees,
  type WithdrawalSource,
} from '@/lib/wealth/withdrawal';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { TrendingUp } from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { Text } from 'react-native';

const FLOW = 'wealth_withdraw';

function sourceDisplayName(
  source: WithdrawalSource,
  funds: readonly FundDetailsResponse[] | undefined,
): string {
  if (!source.order) return source.label;
  return orderDisplayName(
    source.order,
    funds,
    source.order.fundName || source.label,
  );
}

function WithdrawFlow() {
  const foliosQuery = useWithdrawableFoliosQuery();
  const ordersQuery = useWealthOrdersQuery();
  const fundsQuery = useFundsQuery({
    enabled:
      ordersQuery.data !== undefined &&
      !ordersCarryFundAlias(ordersQuery.data.data),
  });
  const summaryQuery = usePortfolioSummaryQuery();
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const { navigateOnce } = useNavigateOnce();
  const { onBack } = useScreenBack(href(AppRoute.Home));
  useRefetchOnRefocus(foliosQuery.refetch);
  useRefetchOnRefocus(ordersQuery.refetch);
  useRefetchOnRefocus(summaryQuery.refetch);

  const withdrawableSources = useMemo(
    () =>
      buildWithdrawalSources(foliosQuery.data ?? [], ordersQuery.data?.data),
    [ordersQuery.data, foliosQuery.data],
  );
  const investingSources = useMemo(
    () => buildInvestingSources(ordersQuery.data?.data),
    [ordersQuery.data],
  );
  const hasWithdrawableSources = withdrawableSources.length > 0;
  // Nothing withdrawable yet: show the investments still getting invested, so
  // the user sees their money is on its way rather than "no investments".
  const sources = hasWithdrawableSources
    ? withdrawableSources
    : investingSources;
  const selectedSource =
    sources.find((source) => source.key === draft.sourceKey) ??
    (sources.length === 1 ? sources[0] : null);
  const totalWithdrawableAmount = sumRupees(
    withdrawableSources.map((source) => source.withdrawableAmount),
  );
  const isOrdersLoading = isQueryInitialLoading(ordersQuery);
  const isSummaryLoading = isQueryInitialLoading(summaryQuery);
  const pendingAmount = summaryQuery.data?.pendingInvestmentAmount ?? 0;
  const pendingInvestmentSubtitle = pendingTransitCopy(
    pendingAmount,
    summaryQuery.data?.pendingPayments,
    summaryQuery.data?.earliestExpectedAllotmentAt,
  ).subtitle;
  const unavailableQuery = [foliosQuery, ordersQuery, summaryQuery].find(
    (query) => isQueryUnavailable<unknown>(query),
  );
  const isRetrying =
    foliosQuery.isRefetching ||
    ordersQuery.isRefetching ||
    summaryQuery.isRefetching;
  const canContinue =
    hasWithdrawableSources && selectedSource !== null && !isOrdersLoading;

  useEffect(() => {
    if (!foliosQuery.error) return;
    logApiError(foliosQuery.error, {
      api: 'wealth/folios',
      flow: FLOW,
      screen: 'overview',
      action: 'load',
    });
  }, [foliosQuery.error]);

  const handleRetryPress = useSubmitGuard(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_RETRY, {
      screen_is_overview: true,
    });
    try {
      await refetchUnavailableQueries([foliosQuery, ordersQuery, summaryQuery]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/folios',
        flow: FLOW,
        screen: 'overview',
        action: 'retry',
      });
    }
  });

  const handleSourceChange = (sourceKey: string) => {
    haptics.selection();
    setDraft({ sourceKey });
  };

  const handlePendingInvestmentPress = () => {
    router.push(historyRoute());
  };

  const handleContinuePress = () => {
    if (!selectedSource) return;
    navigateOnce(() => {
      setDraft({ sourceKey: selectedSource.key });
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
        screen_is_overview: true,
        available_fund_count: sources.length,
      });
      router.push(href(AppRoute.WealthWithdrawAmount));
    });
  };

  const handleStartSipPress = () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_EMPTY_START_SIP);
    startNewSip();
  };

  const header = (
    <WithdrawPageHeader
      faqPage={FAQPage.WITHDRAW}
      pageName="Withdraw funds"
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
          retrying={isRetrying}
          title="Could not load withdrawal details"
          onRetry={handleRetryPress}
        />
      </Page>
    );
  }

  if (sources.length === 0 && isOrdersLoading) {
    return <WithdrawLoadingPage header={header} skeletonHeights={[10]} />;
  }

  if (sources.length === 0 && isQueryUnavailable(ordersQuery)) {
    return (
      <Page>
        {header}
        <QueryRecoveryState
          error={ordersQuery.error}
          retrying={isRetrying}
          title="Couldn't check your investments"
          onRetry={handleRetryPress}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      {header}
      <PageHeading highlightedText="Withdraw" trailingText="your money" />
      <SectionCard>
        <Text className="font-mulish-bold text-mobile-tertiary-text uppercase text-text-secondary">
          Available to withdraw
        </Text>
        <Text
          className={cn(
            'font-mulish-bold text-mobile-h1-nos-only',
            totalWithdrawableAmount > 0
              ? 'text-text-highlighted-text'
              : 'text-text-tertiary',
          )}
        >
          {formatTransactionAmount(totalWithdrawableAmount)}
        </Text>
        {isSummaryLoading ? <CardSkeleton height={3} /> : null}
        {!isSummaryLoading && pendingAmount > 0 ? (
          <GrowStrip
            title={`${formatTransactionAmount(pendingAmount)} is still getting invested`}
            subtitle={pendingInvestmentSubtitle}
            onPress={handlePendingInvestmentPress}
          />
        ) : null}
      </SectionCard>
      {unavailableQuery ? (
        <QueryRecoveryState
          error={unavailableQuery.error}
          retrying={isRetrying}
          title="Some investment details are unavailable"
          onRetry={handleRetryPress}
        />
      ) : null}
      {sources.length === 0 ? (
        <FeedbackState
          className="rounded-xl bg-bg-card"
          icon={TrendingUp}
          tone="info"
          title="No investments yet"
          description="Your investments show up here once they're invested"
        />
      ) : (
        <SectionCard
          title={
            hasWithdrawableSources ? 'Pick one to withdraw from' : undefined
          }
          surface="plain"
        >
          {isOrdersLoading ? (
            <CardSkeleton height={14} />
          ) : (
            <RadioGroup
              value={selectedSource?.key ?? ''}
              variant="outline"
              size="md"
              gap="lg"
              radioPosition="right-top"
              itemClassName="rounded-3xl border-2 bg-bg-card p-4"
              controlClassName="absolute right-4 top-4 shrink-0 border"
              accessibilityLabel="Investment to withdraw from"
              onValueChange={handleSourceChange}
            >
              {sources.map((source) => (
                <RadioGroupItem
                  key={source.key}
                  value={source.key}
                  contentClassName="min-w-0 flex-1"
                  accessibilityLabel={source.label}
                >
                  <WithdrawalSourceOption
                    source={source}
                    displayName={sourceDisplayName(source, fundsQuery.data)}
                  />
                </RadioGroupItem>
              ))}
            </RadioGroup>
          )}
        </SectionCard>
      )}
      {hasWithdrawableSources ? (
        <SectionCard
          title="Questions about withdrawing"
          surface="plain"
          className="gap-4"
        >
          <Accordion collapsible variant="default">
            {WITHDRAW_FAQ_ITEMS.map((faqItem) => (
              <AccordionItem key={faqItem.id} value={faqItem.id}>
                <AccordionTrigger>{faqItem.question}</AccordionTrigger>
                <AccordionContent>
                  <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
                    <Numerals>{faqItem.answer}</Numerals>
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </SectionCard>
      ) : null}
      <PageFooter>
        {sources.length === 0 ? (
          <Button size="lg" widthStyle="fill" onPress={handleStartSipPress}>
            Start a SIP
          </Button>
        ) : (
          <Button
            size="lg"
            widthStyle="fill"
            status={canContinue ? 'default' : 'disabled'}
            onPress={handleContinuePress}
          >
            Choose how much to take out
          </Button>
        )}
      </PageFooter>
    </Page>
  );
}

export default function WithdrawScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="overview">
      <WithdrawFlow />
    </ErrorBoundary>
  );
}
