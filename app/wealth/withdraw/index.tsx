import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  useHoldingsQuery,
  useRedemptionInfoQuery,
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { getSipLifecyclePhase } from '@/api/services/wealth/sip-status-policy';
import {
  HelpDrawer,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { BorrowComparisonTable } from '@/components/app/home/withdraw/borrow-comparison-table';
import { BorrowPromoBanner } from '@/components/app/home/withdraw/borrow-promo-banner';
import { InvestedFundsCard } from '@/components/app/home/withdraw/invested-funds-card';
import { ReadyToWithdrawCard } from '@/components/app/home/withdraw/ready-to-withdraw-card';
import { WithdrawEmptyState } from '@/components/app/home/withdraw/withdraw-empty-state';
import {
  WithdrawModeSelector,
  type WithdrawMode,
} from '@/components/app/home/withdraw/withdraw-mode-selector';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { openHomeScreen } from '@/lib/home/home-navigation';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import {
  activityTransactionsRoute,
  AppRoute,
  helpCenterRoute,
  href,
} from '@/lib/routes';
import { openSupportWhatsApp } from '@/lib/support';
import { cn } from '@/lib/utils';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const FLOW = 'wealth_withdraw';

function WithdrawFlow() {
  const query = useRedemptionInfoQuery();
  const [helpVisible, setHelpVisible] = useState(false);
  // Withdraw, not borrow, is the default: this screen is what the user asked
  // for, and a footer that quietly starts a loan flow instead is not a choice
  // they made. Borrow is argued for by the table, then picked.
  const [mode, setMode] = useState<WithdrawMode>('withdraw');
  // Withdraw starts from the dashboard quick-access row and nowhere else.
  const { onBack } = useScreenBack(href(AppRoute.Home));
  const totalAvailable = useMemo(
    () =>
      (query.data ?? []).reduce(
        (total, item) =>
          total + Math.max(0, Number(item.maxRedemptionAmount) || 0),
        0,
      ),
    [query.data],
  );

  // Holdings, not `redemption/info`, is the list of funds the user is actually
  // invested in: core-server filters redeemable entries at or below zero out of
  // that response, so a fund whose units are still settling would vanish.
  const holdingsQuery = useHoldingsQuery();
  // The ISIN↔fundId bridge. `redemption/info` is keyed by fundId while holdings
  // are keyed by ISIN, and only the fund list carries both.
  const fundsQuery = useFundsQuery();
  const investedFunds = useMemo(() => {
    const redeemableByFundId = new Map(
      (query.data ?? []).map((item) => [
        item.fundId,
        Math.max(0, Number(item.maxRedemptionAmount) || 0),
      ]),
    );
    const fundIdByIsin = new Map(
      (fundsQuery.data ?? []).map((fund) => [
        fund.isin.toUpperCase(),
        fund.fundId,
      ]),
    );

    return (holdingsQuery.data?.holdings ?? [])
      .filter((holding) => holding.schemeName?.trim())
      .map((holding) => {
        const fundId = fundIdByIsin.get(holding.isin.toUpperCase());
        return {
          key: holding.isin || fundId || holding.schemeName,
          name: holding.schemeName.trim(),
          redeemableAmount: fundId ? (redeemableByFundId.get(fundId) ?? 0) : 0,
        };
      });
  }, [fundsQuery.data, holdingsQuery.data, query.data]);

  /**
   * Money already withdrawn but not yet credited.
   *
   * Read from the transactions feed, which is the only place a redemption's
   * progress is exposed: `submitted` and `processing` are the two non-terminal
   * withdrawal states core-server reports. Null when nothing is in flight, so
   * the row does not render at all.
   */
  const transactionsQuery = useTransactionsQuery();
  const settlingAmount = useMemo(() => {
    const rows = transactionsQuery.data?.data ?? [];
    const total = rows
      .filter(
        (item) =>
          item.type === 'withdrawal' &&
          (item.status === 'submitted' || item.status === 'processing'),
      )
      .reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    return total > 0 ? total : null;
  }, [transactionsQuery.data]);

  /**
   * How many SIPs are live right now.
   *
   * Only `order_active` counts: a cancelled or failed order is gone, and one
   * still working through setup has never taken money, so both leave the user
   * in the same place as someone who never started — the screen should offer
   * them a SIP, not a support conversation. With a live SIP and nothing
   * withdrawable, the settlement cycle is the only explanation the screen can
   * offer, and anything beyond it is a support matter.
   */
  const ordersQuery = useWealthOrdersQuery();
  const ordersUnavailable = isQueryUnavailable(ordersQuery);
  const optionalUnavailable =
    isQueryUnavailable(holdingsQuery) ||
    isQueryUnavailable(fundsQuery) ||
    isQueryUnavailable(transactionsQuery);
  const portfolioDetailsUnavailable =
    isQueryUnavailable(holdingsQuery) || isQueryUnavailable(fundsQuery);
  const portfolioDetailsLoading =
    (holdingsQuery.data === undefined && holdingsQuery.isPending) ||
    (fundsQuery.data === undefined && fundsQuery.isPending);
  const transactionsLoading =
    transactionsQuery.data === undefined && transactionsQuery.isPending;
  const optionalError =
    (isQueryUnavailable(holdingsQuery) ? holdingsQuery.error : undefined) ??
    (isQueryUnavailable(fundsQuery) ? fundsQuery.error : undefined) ??
    (isQueryUnavailable(transactionsQuery)
      ? transactionsQuery.error
      : undefined);
  const activeSipCount = useMemo(
    () =>
      (ordersQuery.data?.data ?? []).filter(
        (order) => getSipLifecyclePhase(order.status) === 'active',
      ).length,
    [ordersQuery.data],
  );
  const hasActiveSip = activeSipCount > 0;

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/redemption/info',
      flow: FLOW,
      screen: 'overview',
      action: 'load',
    });
  }, [query.error]);

  const runRetry = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_RETRY, {
      screen_is_overview: true,
    });
    try {
      await refetchUnavailableQueries([
        query,
        holdingsQuery,
        fundsQuery,
        transactionsQuery,
        ordersQuery,
      ]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemption/info',
        flow: FLOW,
        screen: 'overview',
        action: 'retry',
      });
    }
  }, [fundsQuery, holdingsQuery, ordersQuery, query, transactionsQuery]);
  const retry = useSubmitGuard(runRetry);
  const retrying =
    query.isRefetching ||
    holdingsQuery.isRefetching ||
    fundsQuery.isRefetching ||
    transactionsQuery.isRefetching ||
    ordersQuery.isRefetching;

  if (query.isLoading && !query.data) {
    return (
      <Page contentClassName="gap-4">
        <CardSkeleton height={4} />
        <CardSkeleton height={10} />
        <CardSkeleton height={14} />
      </Page>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Page>
        <QueryRecoveryState
          copyOptions={{
            api: 'wealth/redemption/info',
            fallback: 'Check your connection and try again.',
          }}
          error={query.error}
          retrying={retrying}
          title="Could not load withdrawal details"
          onRetry={retry}
        />
      </Page>
    );
  }

  const hasRedeemable = query.data?.some(
    (item) =>
      Boolean(item.fundId?.trim()) && Number(item.maxRedemptionAmount) > 0,
  );

  if (!hasRedeemable) {
    if (ordersQuery.data === undefined && ordersQuery.isPending) {
      return (
        <Page contentClassName="gap-4">
          <CardSkeleton height={4} />
          <CardSkeleton height={10} />
        </Page>
      );
    }
    if (ordersUnavailable) {
      return (
        <Page contentClassName="justify-center">
          <QueryRecoveryState
            error={ordersQuery.error}
            retrying={retrying}
            title="Couldn't check your investments"
            onRetry={retry}
          />
        </Page>
      );
    }
    return (
      <>
        <Page contentClassName="gap-6">
          <PageHeader
            leftContent={<IconButton variant="back" onPress={onBack} />}
            rightContent={
              <IconButton variant="help" onPress={() => setHelpVisible(true)} />
            }
          />

          <WithdrawEmptyState />

          <PageFooter>
            <Button
              size="lg"
              status={ordersQuery.isLoading ? 'loading' : 'default'}
              widthStyle="fill"
              onPress={() => {
                if (hasActiveSip) {
                  logEvent(
                    ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_EMPTY_CONTACT_SUPPORT,
                    { active_sip_count: activeSipCount },
                  );
                  openSupportWhatsApp({ flow: FLOW, screen: 'overview_empty' });
                  return;
                }
                logEvent(
                  ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_EMPTY_START_SIP,
                  { active_sip_count: activeSipCount },
                );
                startNewSip();
              }}
            >
              {hasActiveSip ? 'Contact Support' : 'Start a ₹50 daily SIP'}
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

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <PageHeading highlightedText="Withdraw" trailingText="your money" />

        <ReadyToWithdrawCard
          amount={totalAvailable}
          settlingAmount={settlingAmount}
          onPressSettling={() => {
            logEvent(
              ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED,
            );
            router.push(activityTransactionsRoute({ type: 'withdrawal' }));
          }}
        />
        {transactionsLoading ? <CardSkeleton height={3} /> : null}
        {optionalUnavailable ? (
          <QueryRecoveryState
            error={optionalError}
            retrying={retrying}
            title="Some withdrawal details are unavailable"
            onRetry={retry}
          />
        ) : null}
        {portfolioDetailsLoading ? (
          <CardSkeleton height={14} />
        ) : portfolioDetailsUnavailable ? null : (
          <InvestedFundsCard funds={investedFunds} />
        )}
        <WithdrawModeSelector
          value={mode}
          onChange={(next) => {
            setMode(next);
            logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_MODE_SELECTED, {
              mode: next,
            });
          }}
        />
        <BorrowComparisonTable redeemableAmount={totalAvailable} />
        <BorrowPromoBanner />
        <View className="w-full gap-4">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Questions you might have
          </Text>
          <Accordion collapsible variant="default">
            {WITHDRAW_FAQ_ITEMS.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger textClassName="font-mulish-bold text-mobile-secondary-text leading-[150%]">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent>
                  <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                    <Numerals>{item.answer}</Numerals>
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-1"
            onPress={() =>
              router.push(helpCenterRoute(href(AppRoute.WealthWithdraw)))
            }
          >
            <Text
              className={cn(
                'underline',
                'font-mulish-bold text-mobile-hyperlinks leading-[150%] text-text-link underline',
              )}
            >
              More questions
            </Text>
            <NativeWindLucideIcon
              className="text-text-link"
              icon={ArrowRight}
              size={14}
            />
          </Pressable>
        </View>

        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          *Mutual Funds are subject to market risk, read all scheme related
          documents carefully. Borrowing rates are linked to RBI REPO rate.
          Please check the latest offer in the borrow section.
        </Text>

        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            onPress={() => {
              if (mode === 'borrow') {
                logEvent(
                  ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_BORROW_CONTINUE,
                  { redeemable_amount: totalAvailable },
                );
                openHomeScreen('borrow');
                return;
              }

              useWealthRedemptionFlowStore.getState().resetRedemptionFlow();
              logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
                screen_is_overview: true,
                available_fund_count: query.data?.length ?? 0,
              });
              router.push(href(AppRoute.WealthWithdrawAmount));
            }}
          >
            {mode === 'borrow' ? 'Continue to borrow' : 'Continue to withdraw'}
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

export default function WithdrawScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="overview">
      <WithdrawFlow />
    </ErrorBoundary>
  );
}
