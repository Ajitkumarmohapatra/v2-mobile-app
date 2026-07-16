import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useWealthDashboard } from '@/hooks/home';
import { ROUTES } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { HomeActionButtons } from '@/components/app/home/home-action-buttons';
import { HomeBottomNav } from '@/components/app/home/home-bottom-nav';
import { HomeFaq } from '@/components/app/home/home-faq';
import { HomeAvatarButton } from '@/components/app/home/home-header';
import { HomePromoCarousel } from '@/components/app/home/home-promo-carousel';
import { OverviewCarousel } from '@/components/app/home/overview-carousel';
import { QuickAccessRow } from '@/components/app/home/quick-access-row';
import { SipBasketCard } from '@/components/app/home/sip-basket-card';
import { TotalValueCard } from '@/components/app/home/total-value-card';

/**
 * Home dashboard (`5723:20630`).
 * Shown after SIP onboarding completes via “Go to home”.
 */
export default function HomeScreen() {
  const dashboard = useWealthDashboard();
  if (dashboard.loading)
    return (
      <Page className="bg-bg-page">
        <View className="gap-space-16">
          <View className="bg-bg-muted h-40 animate-pulse rounded-small-card" />
          <View className="bg-bg-muted h-28 animate-pulse rounded-small-card" />
          <View className="bg-bg-muted h-28 animate-pulse rounded-small-card" />
        </View>
      </Page>
    );
  return (
    <Page className="bg-bg-page" contentClassName="gap-space-16">
      <PageHeader
        leftContent={<HomeAvatarButton />}
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />
      <HomePromoCarousel />
      <TotalValueCard
        totalValue={dashboard.summary?.currentMarketValue}
        returns={dashboard.summary?.returnsAndLoss}
        returnsPercentage={dashboard.summary?.returnsAndLossPercentage}
        pendingAmount={dashboard.summary?.pendingInvestmentAmount}
      />
      <HomeActionButtons />

      {dashboard.hasError ? (
        <View className="gap-space-8 rounded-small-card bg-semantic-error-bg p-space-12">
          <Text className="text-semantic-error">
            Some dashboard data couldn&apos;t be refreshed.
          </Text>
          <Button
            status={dashboard.refreshing ? 'disabled' : 'default'}
            onPress={() => void dashboard.retry()}
          >
            Retry
          </Button>
        </View>
      ) : null}

      {dashboard.pending.length ? (
        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Pending SIP
          </Text>
          {dashboard.pending.map((item) => (
            <SipBasketCard
              key={item.id}
              className="rounded-small-card border-[0.5px] border-brand-secondary"
              item={item}
              showChevron
            />
          ))}
        </View>
      ) : null}

      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Your SIP
        </Text>
        <View className="w-full gap-space-8">
          {dashboard.active.map((sip) => (
            <SipBasketCard
              key={sip.id}
              className="rounded-small-card border-[0.5px] border-border"
              item={sip}
              onPress={() =>
                router.push({
                  pathname: '/home/fund/[id]',
                  params: { id: sip.id, name: sip.name },
                })
              }
              showChevron
            />
          ))}
          {!dashboard.active.length ? (
            <View className="rounded-small-card bg-bg-card p-space-16">
              <Text className="text-text-secondary">No active SIPs yet.</Text>
              <Button onPress={() => router.push(ROUTES.investCreate)}>
                Start a SIP
              </Button>
            </View>
          ) : null}
        </View>
      </View>

      <QuickAccessRow />
      <OverviewCarousel />
      <HomeFaq />

      <PageFooter>
        <HomeBottomNav />
      </PageFooter>
    </Page>
  );
}
