import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
  useWithdrawableFoliosQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { getSipLifecyclePhase } from '@/api/services/wealth/sip-status-policy';
import type { FundDetailsResponse } from '@/api/types/wealth';
import { QueryRecoveryState } from '@/components/app/_shared';
import { GrowStrip } from '@/components/app/home/grow-strip';
import { WithdrawEmptyState } from '@/components/app/home/withdraw/withdraw-empty-state';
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
import { openSupportWhatsApp } from '@/lib/support';
import {
  orderDisplayName,
  ordersCarryFundAlias,
} from '@/lib/wealth/fund-display-name';
import { pendingTransitCopy } from '@/lib/wealth/grow-dashboard-model';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  buildWithdrawalSources,
  sumRupees,
  type WithdrawalSource,
} from '@/lib/wealth/withdrawal';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Text } from 'react-native';

const FLOW = 'wealth_withdraw';

type EmptyStateAction =
  'view_pending_investment' | 'contact_support' | 'start_sip';

const EMPTY_STATE_ACTION_LABEL: Record<EmptyStateAction, string> = {
  view_pending_investment: 'View investment status',
  contact_support: 'Contact Support',
  start_sip: 'Start a ₹50 daily SIP',
};

function getEmptyStateAction(
  pendingAmount: number,
  activeSipCount: number,
): EmptyStateAction {
  if (pendingAmount > 0) return 'view_pending_investment';
  if (activeSipCount > 0) return 'contact_support';
  return 'start_sip';
}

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

  const sources = useMemo(
    () =>
      buildWithdrawalSources(foliosQuery.data ?? [], ordersQuery.data?.data),
    [ordersQuery.data, foliosQuery.data],
  );
  const selectedSource =
    sources.find((source) => source.key === draft.sourceKey) ??
    (sources.length === 1 ? sources[0] : null);
  const totalWithdrawableAmount = sumRupees(
    sources.map((source) => source.withdrawableAmount),
  );
  const isOrdersLoading = isQueryInitialLoading(ordersQuery);
  const isSummaryLoading = isQueryInitialLoading(summaryQuery);
  const pendingAmount = summaryQuery.data?.pendingInvestmentAmount ?? 0;
  const pendingInvestmentSubtitle = pendingTransitCopy(
    pendingAmount,
    summaryQuery.data?.pendingPayments,
    summaryQuery.data?.earliestExpectedAllotmentAt,
  ).subtitle;
  const activeSipCount = (ordersQuery.data?.data ?? []).filter(
    (order) => getSipLifecyclePhase(order.status) === 'live',
  ).length;
  const hasInvestments =
    (ordersQuery.data?.data.length ?? 0) > 0 || pendingAmount > 0;
  const emptyStateAction = getEmptyStateAction(pendingAmount, activeSipCount);
  const unavailableQuery = [foliosQuery, ordersQuery, summaryQuery].find(
    (query) => isQueryUnavailable<unknown>(query),
  );
  const isRetrying =
    foliosQuery.isRefetching ||
    ordersQuery.isRefetching ||
    summaryQuery.isRefetching;
  const canContinue = selectedSource !== null && !isOrdersLoading;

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

  const handleEmptyStateActionPress = () => {
    switch (emptyStateAction) {
      case 'view_pending_investment':
        router.push(historyRoute());
        return;
      case 'contact_support':
        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_EMPTY_CONTACT_SUPPORT, {
          active_sip_count: activeSipCount,
        });
        openSupportWhatsApp({ flow: FLOW, screen: 'overview_empty' });
        return;
      case 'start_sip':
        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_EMPTY_START_SIP, {
          active_sip_count: activeSipCount,
        });
        startNewSip();
        return;
    }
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

  if (sources.length === 0) {
    return (
      <Page contentClassName="gap-6">
        {header}
        <WithdrawEmptyState hasInvestments={hasInvestments} />
        {isSummaryLoading ? <CardSkeleton height={4} /> : null}
        {isQueryUnavailable(summaryQuery) ? (
          <QueryRecoveryState
            error={summaryQuery.error}
            retrying={isRetrying}
            title="Could not check money getting invested"
            onRetry={handleRetryPress}
          />
        ) : null}
        {pendingAmount > 0 ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            {formatTransactionAmount(pendingAmount)} is still getting invested.
          </Text>
        ) : null}
        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            status={isSummaryLoading ? 'loading' : 'default'}
            onPress={handleEmptyStateActionPress}
          >
            {EMPTY_STATE_ACTION_LABEL[emptyStateAction]}
          </Button>
        </PageFooter>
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
        <Text className="font-mulish-bold text-mobile-h1-nos-only text-text-highlighted-text">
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
      <SectionCard title="Pick one to withdraw from" surface="plain">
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
      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          status={canContinue ? 'default' : 'disabled'}
          onPress={handleContinuePress}
        >
          Choose how much to take out
        </Button>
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
