import { IconButton } from '@/components/app/_shared';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { ACTIVE_SIPS, PENDING_SIP } from './_shared/home-data';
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
  return (
    <Page className="bg-bg-page" contentClassName="gap-space-16">
      <PageHeader
        leftContent={<HomeAvatarButton />}
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />
        <HomePromoCarousel />
        <TotalValueCard />
        <HomeActionButtons />

        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Pending SIP
          </Text>
          <SipBasketCard
            className="rounded-small-card border-[0.5px] border-brand-secondary"
            item={PENDING_SIP}
            showChevron
          />
        </View>

        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Your SIP
          </Text>
          <View className="w-full gap-space-8">
            {ACTIVE_SIPS.map((sip) => (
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
