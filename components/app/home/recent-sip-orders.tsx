import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { HomeCarousel } from '@/components/app/home/home-carousel';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useRecentSipOrders } from '@/hooks/home';
import { sipOrderLiveRoute } from '@/lib/routes';
import type { RecentSipOrder } from '@/lib/wealth/recent-orders-model';
import { router } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

function openOrder(order: RecentSipOrder): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RECENT_ORDER_OPENED);
  router.push(sipOrderLiveRoute(order.id, 'home_carousel'));
}

function RecentSipOrderCard({ order }: { order: RecentSipOrder }) {
  return (
    <Card
      align="center"
      bg="card"
      border
      className=" rounded-xl "
      contentClassName="gap-3 px-4 py-3"
      orientation="horizontal"
      onPress={() => openOrder(order)}
    >
      <View className="size-10 items-center justify-center rounded-lg bg-bg-icon-bg">
        <NativeWindLucideIcon
          className="text-semantic-success"
          icon={Check}
          size={24}
          strokeWidth={1}
        />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary">
          {`${order.title} · ${order.note}`}
        </Text>
        <Text
          className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary"
          numberOfLines={1}
        >
          <Numerals>
            {order.cadence
              ? `${order.amount} · ${order.cadence}`
              : order.amount}
          </Numerals>
        </Text>
      </View>

      <NativeWindLucideIcon
        className="text-text-tertiary"
        icon={ChevronRight}
        size={20}
      />
    </Card>
  );
}

/**
 * SIPs confirmed in the last 24 hours, above Total value.
 *
 * Renders nothing when there are none: an empty state here would be a
 * permanent strip announcing that nothing happened.
 */
export function RecentSipOrders() {
  const orders = useRecentSipOrders();
  if (!orders.length) return null;

  return (
    <HomeCarousel
      slides={orders.map((order) => ({
        id: order.id,
        content: <RecentSipOrderCard order={order} />,
      }))}
      stretch
    />
  );
}
