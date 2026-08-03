import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  useHoldingsQuery,
  useRedemptionInfoQuery,
  useTransactionsQuery,
} from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { BorrowComparisonTable } from '@/components/app/home/withdraw/borrow-comparison-table';
import { BorrowPromoBanner } from '@/components/app/home/withdraw/borrow-promo-banner';
import { InvestedFundsCard } from '@/components/app/home/withdraw/invested-funds-card';
import { ReadyToWithdrawCard } from '@/components/app/home/withdraw/ready-to-withdraw-card';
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
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

const FLOW = 'wealth_withdraw';

function WithdrawFlow() {
  const query = useRedemptionInfoQuery();
  const [helpVisible, setHelpVisible] = useState(false);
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
      await query.refetch({ throwOnError: true });
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemption/info',
        flow: FLOW,
        screen: 'overview',
        action: 'retry',
      });
    }
  }, [query]);
  const retry = useSubmitGuard(runRetry);

  if (query.isLoading && !query.data) {
    return (
      <Page contentClassName="gap-space-16">
        <CardSkeleton height={4} />
        <CardSkeleton height={10} />
        <CardSkeleton height={14} />
      </Page>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Page>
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

  if (
    !query.data?.some(
      (item) =>
        Boolean(item.fundId?.trim()) && Number(item.maxRedemptionAmount) > 0,
    )
  ) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Go home"
          description="Your redeemable funds will appear here once available."
          title="No funds available to withdraw"
          onAction={() => router.replace(href(AppRoute.Home))}
        />
      </Page>
    );
  }

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <Text className="font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
          <Text className="font-helvetica-bold-italic text-brand-secondary">
            Redeem
          </Text>
          <Text className="font-helvetica-bold text-text-primary">
            {' '}
            your funds
          </Text>
        </Text>

        <ReadyToWithdrawCard
          amount={totalAvailable}
          settlingAmount={settlingAmount}
          onPressSettling={() => router.push(href(AppRoute.WealthTransactions))}
        />
        <InvestedFundsCard funds={investedFunds} />
        <BorrowComparisonTable />
        <BorrowPromoBanner />

        <View className="w-full gap-space-8">
          <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
            Questions you might have
          </Text>
          <Accordion collapsible variant="card">
            {WITHDRAW_FAQ_ITEMS.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>
                  <Text className="font-helvetica text-mobile-body-text leading-[125%] text-text-secondary">
                    <Numerals>{item.answer}</Numerals>
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-1"
            onPress={() => router.replace('/help-center')}
          >
            <Text
              className={cn(
                'underline',
                'font-helvetica-bold text-mobile-hyperlinks leading-[14px] text-text-link underline',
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

        <Text className="font-helvetica text-mobile-tertiary-text leading-[10px] text-text-secondary">
          *Mutual Funds are subject to market risk, read all scheme related
          documents carefully. Borrowing rates are linked to RBI REPO rate.
          Please check the latest offer in the borrow section.
        </Text>

        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            onPress={() => {
              useWealthRedemptionFlowStore.getState().resetRedemptionFlow();
              logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_CONTINUE, {
                screen_is_overview: true,
                available_fund_count: query.data.length,
              });
              router.push(href(AppRoute.WealthWithdrawAmount));
            }}
          >
            Continue to withdraw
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
