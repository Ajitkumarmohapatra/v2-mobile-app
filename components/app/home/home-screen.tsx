import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { HomeActionButtons } from '@/components/app/home/home-action-buttons';
import { HomeBottomNav } from '@/components/app/home/home-bottom-nav';
import { HomeFaq } from '@/components/app/home/home-faq';
import { HomeAvatarButton } from '@/components/app/home/home-header';
import { OverviewCarousel } from '@/components/app/home/overview-carousel';
import { QuickAccessRow } from '@/components/app/home/quick-access-row';
import {
  SipBasketCard,
  type HomeSipItem,
} from '@/components/app/home/sip-basket-card';
import { TotalValueCard } from '@/components/app/home/total-value-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useTotalValueCard, useWealthDashboard } from '@/hooks/home';
import { errorCopy } from '@/lib/errors';
import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';
import { sipDetailsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';

const FLOW = 'wealth_dashboard';

function DashboardSkeleton() {
  return (
    <Page className="bg-bg-page" contentClassName="gap-4">
      <CardSkeleton height={4} />
      <CardSkeleton height={7} />
      <CardSkeleton height={7} />
      <CardSkeleton height={10} />
    </Page>
  );
}

/** Active SIPs only — a SIP still in setup resumes its step instead. */
function openSip(item: HomeSipItem): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_OPENED, {
    is_pending: false,
  });
  // Only the order id travels. The screen resolves the fund itself, so a stale
  // display name from the dashboard can never become its title.
  router.push(sipDetailsRoute(item.id));
}

function WealthDashboardFlow() {
  const dashboard = useWealthDashboard();
  const totalValue = useTotalValueCard();
  const [helpVisible, setHelpVisible] = useState(false);

  if (dashboard.loading) return <DashboardSkeleton />;

  if (dashboard.fatalError) {
    return (
      <Page className="bg-bg-page">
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
      </Page>
    );
  }

  return (
    <>
      <Page
        bottomClearance="navigation"
        className="bg-bg-page"
        contentClassName="gap-8"
      >
        <PageHeader
          leftContent={<HomeAvatarButton />}
          rightContent={
            <IconButton
              variant="help"
              onPress={() => {
                logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_HELP_OPENED);
                setHelpVisible(true);
              }}
            />
          }
        />
        <TotalValueCard
          model={totalValue}
          onRetry={() => {
            void dashboard.retry();
          }}
        />
        <HomeActionButtons />

        {dashboard.hasError ? (
          <View className="gap-2 rounded-small-card bg-semantic-error-bg p-3">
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
                className="rounded-small-card border-[0.5px] border-brand-secondary"
                item={item}
                showChevron
                onPress={item.setup?.onResume}
              />
            ))}
          </View>
        ) : null}

        <View className="w-full gap-2">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Your SIP
          </Text>
          <View className="w-full gap-2">
            {dashboard.active.map((sip) => (
              <SipBasketCard
                key={sip.id}
                className="rounded-small-card border-[0.5px] border-border"
                item={sip}
                showChevron
                onPress={() => openSip(sip)}
              />
            ))}
            {!dashboard.active.length && !dashboard.ordersUnavailable ? (
              <View className="gap-4 rounded-small-card bg-bg-card p-4">
                <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
                  No active SIPs yet.
                </Text>
                <Button
                  onPress={() => {
                    logEvent(
                      ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE,
                      {
                        source_is_empty_state: true,
                      },
                    );
                    startNewSip();
                  }}
                >
                  Start a SIP
                </Button>
              </View>
            ) : null}
          </View>
        </View>

        <QuickAccessRow />
        <OverviewCarousel />
        <HomeFaq />
      </Page>
      <HomeBottomNav />
      <HelpDrawer
        items={HOME_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        subtitle="Everything about your money, in plain words"
        supportContext={{ flow: FLOW, screen: 'home' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

export default function HomeScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="home">
      <WealthDashboardFlow />
    </ErrorBoundary>
  );
}
