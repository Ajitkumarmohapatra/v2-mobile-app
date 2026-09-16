import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useWealthOrdersQuery } from '@/api/queries/wealth/useWealthQueries';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Card } from '@/components/ui-v2/card';
import { Page, PageHeader, PageScroll } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { homeRoute, sipOrderLiveRoute } from '@/lib/routes';
import {
  confirmedCadence,
  growDate,
  growMoney,
  isFreshOrder,
} from '@/lib/wealth/grow-dashboard-model';
import { router } from 'expo-router';
import { Text } from 'react-native';

function collectedPaymentLabel(order: InvestmentOrderListItem): string {
  if (!order.pendingAmount) return 'No action needed';
  const expected = growDate(order.earliestExpectedAllotmentAt);
  const collected = `${growMoney(order.pendingAmount)} collected`;
  return expected ? `${collected} · invested by ${expected}` : collected;
}

export default function ConfirmedOrdersScreen() {
  const orders = useWealthOrdersQuery();
  const { onBack } = useScreenBack(homeRoute('invest'));
  const fresh = orders.data?.data.filter(isFreshOrder) ?? [];
  return (
    <Page className="px-0" contentClassName="px-0">
      <PageHeader
        pageName="Confirmed orders"
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <PageScroll contentClassName="gap-4 p-4">
        {orders.isLoading ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            Loading your orders…
          </Text>
        ) : null}
        {orders.isError && !orders.data ? (
          <FeedbackState
            title="Orders unavailable"
            description="Please try again."
            actionLabel="Retry"
            onAction={() => {
              void orders.refetch();
            }}
          />
        ) : null}
        {orders.data && !fresh.length ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            Your orders have moved on. View your investments for the latest
            status.
          </Text>
        ) : null}
        {fresh.map((order) => (
          <Card
            key={order.id}
            className="rounded-xl"
            contentClassName="gap-2 p-4"
            onPress={() => {
              logEvent(
                ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RECENT_ORDER_OPENED,
              );
              router.push(sipOrderLiveRoute(order.id, 'home_carousel'));
            }}
          >
            <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
              {order.fundName}
            </Text>
            <Text className="font-mulish text-mobile-body-text text-text-secondary">
              {confirmedCadence([order])}
            </Text>
            <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
              {collectedPaymentLabel(order)}
            </Text>
          </Card>
        ))}
      </PageScroll>
    </Page>
  );
}
