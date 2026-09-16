import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href, sipOrderLiveRoute } from '@/lib/routes';
import {
  confirmedCadence,
  isFreshOrder,
} from '@/lib/wealth/grow-dashboard-model';
import { router } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

export function ConfirmBanner({
  orders,
}: {
  orders: readonly InvestmentOrderListItem[];
}) {
  const fresh = orders.filter(isFreshOrder);
  if (!fresh.length) return null;
  return (
    <Card
      bg="card"
      className="rounded-xl"
      orientation="horizontal"
      align="center"
      contentClassName="gap-3 p-4"
      onPress={() => {
        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RECENT_ORDER_OPENED);
        router.push(
          fresh.length === 1
            ? sipOrderLiveRoute(fresh[0].id, 'home_carousel')
            : href(AppRoute.WealthConfirmedOrders),
        );
      }}
    >
      <View className="size-10 items-center justify-center rounded-lg bg-bg-icon-bg">
        <NativeWindLucideIcon
          icon={Check}
          size={24}
          className="text-semantic-success"
        />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
          {fresh.length === 1
            ? 'Order confirmed · no action needed'
            : `${fresh.length} orders confirmed · no action needed`}
        </Text>
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          {confirmedCadence(fresh)}
        </Text>
      </View>
      <NativeWindLucideIcon
        icon={ChevronRight}
        size={18}
        className="text-text-tertiary"
      />
    </Card>
  );
}
