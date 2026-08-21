import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { HomeActionButtons } from '@/components/app/home/home-action-buttons';
import { HOME_BODY } from '@/components/app/home/home-body';
import { HomeFaq } from '@/components/app/home/home-faq';
import { RecentSipOrders } from '@/components/app/home/recent-sip-orders';
import {
  SipBasketCard,
  type HomeSipItem,
} from '@/components/app/home/sip-basket-card';
import { TotalValueCard } from '@/components/app/home/total-value-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { PageScroll } from '@/components/ui-v2/page';
import { useTotalValueCard, useWealthDashboard } from '@/hooks/home';
import { errorCopy } from '@/lib/errors';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { CirclePile } from 'lucide-react-native';
import { useCallback, useRef } from 'react';
import { ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';

function DashboardSkeleton() {
  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-4">
      <CardSkeleton height={4} />
      <CardSkeleton height={7} />
      <CardSkeleton height={7} />
      <CardSkeleton height={10} />
    </PageScroll>
  );
}

function openSip(item: HomeSipItem, isPending = false): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_OPENED, {
    is_pending: isPending,
  });
  // Only the order id travels. The screen resolves the fund itself, so a stale
  // display name from the dashboard can never become its title.
  router.push(sipDetailsRoute(item.id));
}

/**
 * Pending and live SIPs are the same row and the same tap: both open the
 * order's own page. A pending one goes through its resume handler so the
 * dashboard still records the resume, and falls back to a plain open so no card
 * can ever be listed and be dead.
 */
function pressSip(item: HomeSipItem, isPending: boolean): void {
  if (isPending && item.setup?.onResume) {
    item.setup.onResume();
    return;
  }
  openSip(item, isPending);
}

/** The Invest state of the home shell — `/?tab=invest`. */
export function InvestHome() {
  const dashboard = useWealthDashboard();
  const totalValue = useTotalValueCard();
  const scrollRef = useRef<ScrollView | null>(null);
  const sipSectionY = useRef(0);

  const onSipSectionLayout = useCallback((event: LayoutChangeEvent) => {
    sipSectionY.current = event.nativeEvent.layout.y;
  }, []);

  if (dashboard.loading) return <DashboardSkeleton />;

  // A dead dashboard takes over this section and nothing more: the shell's
  // header and tabs stay up, so the user can still reach Borrow and Refer.
  if (dashboard.fatalError) {
    return (
      <PageScroll {...HOME_BODY}>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(dashboard.error, {
            api: 'wealth/dashboard',
            fallback: 'Check your connection and try again.',
          })}
          loading={dashboard.refreshing}
          title="Dashboard unavailable"
          onAction={() => {
            logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RETRY, {
              is_terminal: true,
            });
            void dashboard.retry();
          }}
        />
      </PageScroll>
    );
  }

  return (
    <PageScroll
      {...HOME_BODY}
      contentClassName="gap-6 py-6"
      scrollRef={scrollRef}
    >
      <RecentSipOrders />
      <TotalValueCard model={totalValue} />
      <HomeActionButtons />

      {dashboard.hasError ? (
        <View className="gap-2 rounded-xl  bg-semantic-error-bg p-3">
          <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
            Some dashboard data couldn&apos;t be refreshed.
          </Text>
          <Button
            status={dashboard.refreshing ? 'loading' : 'default'}
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RETRY, {
                is_terminal: false,
              });
              void dashboard.retry();
            }}
          >
            Retry
          </Button>
        </View>
      ) : null}

      {dashboard.pending.length ? (
        <View className="w-full gap-2">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Pending SIP
          </Text>
          {dashboard.pending.map((item) => (
            <SipBasketCard
              key={item.id}
              action={{ label: 'Resume', onPress: () => pressSip(item, true) }}
              item={item}
              className=" rounded-xl  border-[0.5px] border-border"
              onPress={() => pressSip(item, true)}
            />
          ))}
        </View>
      ) : null}

      <View className="w-full gap-2" onLayout={onSipSectionLayout}>
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          Your active SIP
        </Text>
        <View className="w-full gap-2">
          {dashboard.active.map((sip) => (
            <SipBasketCard
              key={sip.id}
              className=" rounded-xl  border-[0.5px] border-border"
              item={sip}
              onPress={() => pressSip(sip, false)}
            />
          ))}
          {!dashboard.active.length && !dashboard.ordersUnavailable ? (
            <View className="gap-4 rounded-xl  bg-bg-card p-4">
              <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
                No active SIPs yet.
              </Text>
              <Button
                onPress={() => {
                  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
                    source_is_empty_state: true,
                  });
                  startNewSip();
                }}
              >
                Start a SIP
              </Button>
            </View>
          ) : null}
        </View>
        {dashboard.active.length ? (
          <Button
            size="md"
            iconPosition="left"
            icon={CirclePile}
            onPress={() => router.push(href(AppRoute.WealthSipList))}
          >
            {`View all investment orders(${dashboard.active.length})`}
          </Button>
        ) : null}
      </View>

      {/* <OverviewCarousel onDailySipPress={scrollToSips} /> */}
      <HomeFaq />
    </PageScroll>
  );
}
