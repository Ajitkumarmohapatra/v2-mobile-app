import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useRedemptionInfoQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { AvailableToWithdrawCard } from '@/components/app/home/withdraw/available-to-withdraw-card';
import { BorrowComparisonTable } from '@/components/app/home/withdraw/borrow-comparison-table';
import { BorrowPromoBanner } from '@/components/app/home/withdraw/borrow-promo-banner';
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
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

const FLOW = 'wealth_withdraw';

function WithdrawFlow() {
  const query = useRedemptionInfoQuery();
  const [helpVisible, setHelpVisible] = useState(false);
  const totalAvailable = useMemo(
    () =>
      (query.data ?? []).reduce(
        (total, item) =>
          total + Math.max(0, Number(item.maxRedemptionAmount) || 0),
        0,
      ),
    [query.data],
  );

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
          pageName="Withdraw"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <Text style={textStyleProps(mobileTextStyles.h1)}>
          <Text className="text-brand-secondary">Redeem</Text>
          <Text className="text-text-primary"> your funds</Text>
        </Text>

        <AvailableToWithdrawCard amount={totalAvailable} />
        <BorrowComparisonTable />
        <BorrowPromoBanner />

        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Questions you might have
          </Text>
          <Accordion collapsible variant="card">
            {WITHDRAW_FAQ_ITEMS.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>
                  <Text
                    className={textStyleClassName(mobileTextStyles.body, {
                      colorClass: 'text-text-secondary',
                    })}
                  >
                    {item.answer}
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-1"
            onPress={() => openSupportEmail({ flow: FLOW, screen: 'overview' })}
          >
            <Text
              className={cn(
                'underline',
                textStyleClassName(mobileTextStyles.hyperlink, {
                  colorClass: 'text-text-link',
                }),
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

        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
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
              router.push(href(AppRoute.WealthWithdrawFolioSelect));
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
