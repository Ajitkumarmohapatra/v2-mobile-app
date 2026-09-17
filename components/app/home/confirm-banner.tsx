import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { sipOrderLiveRoute } from '@/lib/routes';
import {
  confirmedCadence,
  confirmedOrderStatusLine,
  isFreshOrder,
} from '@/lib/wealth/grow-dashboard-model';
import { router } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { Fragment, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

function openOrderStatus(id: string): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RECENT_ORDER_OPENED);
  router.push(sipOrderLiveRoute(id, 'home_carousel'));
}

function ConfirmedOrderRow({
  order,
  onPress,
}: {
  order: InvestmentOrderListItem;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="w-full flex-row items-center gap-4 py-3 active:opacity-70"
      onPress={onPress}
    >
      <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={order.fundName} size="md" />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary"
          numberOfLines={1}
        >
          {order.fundName || 'Your investment'}
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          <Numerals>{confirmedCadence([order])}</Numerals>
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          <Numerals>{confirmedOrderStatusLine(order)}</Numerals>
        </Text>
      </View>
      <NativeWindLucideIcon
        className="text-text-secondary"
        icon={ChevronRight}
        size={18}
      />
    </Pressable>
  );
}

/**
 * Several orders confirmed together. One status page cannot speak for two
 * orders with different amounts and cadences, so the banner opens a sheet with
 * one row per order and each row opens its own status page.
 *
 * Navigation waits for `onClosed`: pushing while the sheet is still presented
 * lands the new screen behind a modal that is about to be torn down.
 */
function ConfirmedOrdersDrawer({
  orders,
  open,
  onClose,
}: {
  orders: readonly InvestmentOrderListItem[];
  open: boolean;
  onClose: () => void;
}) {
  const nextOrderId = useRef<string | null>(null);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      onClosed={() => {
        const id = nextOrderId.current;
        nextOrderId.current = null;
        if (id) openOrderStatus(id);
      }}
      maxHeight="screen-lg"
    >
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text
            accessibilityRole="header"
            className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary"
          >
            {`${orders.length} orders confirmed`}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            No action needed. Open one to see where its money is.
          </Text>
        </View>
        <View className="w-full">
          {orders.map((order, index) => (
            <Fragment key={order.id}>
              {index ? <View className="h-px w-full bg-border-subtle" /> : null}
              <ConfirmedOrderRow
                order={order}
                onPress={() => {
                  nextOrderId.current = order.id;
                  onClose();
                }}
              />
            </Fragment>
          ))}
        </View>
        <Button variant="outline" onPress={onClose}>
          Close
        </Button>
      </View>
    </Drawer>
  );
}

/**
 * "Order confirmed" receipt for every order that has not been allotted yet. One order opens its status page; several open the
 * sheet above.
 */
export function ConfirmBanner({
  orders,
}: {
  orders: readonly InvestmentOrderListItem[];
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const fresh = orders.filter(isFreshOrder);
  if (!fresh.length) return null;
  const multi = fresh.length > 1;
  return (
    <>
      <Card
        bg="card"
        className="rounded-xl"
        orientation="horizontal"
        align="center"
        contentClassName="gap-3 p-4"
        onPress={() => {
          if (multi) {
            logEvent(
              ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RECENT_ORDER_OPENED,
              {
                order_count: fresh.length,
              },
            );
            setDrawerOpen(true);
            return;
          }
          openOrderStatus(fresh[0].id);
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
            {multi
              ? `${fresh.length} orders confirmed · no action needed`
              : 'Order confirmed · no action needed'}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            <Numerals>{confirmedCadence(fresh)}</Numerals>
          </Text>
        </View>
        <NativeWindLucideIcon
          icon={ChevronRight}
          size={18}
          className="text-text-tertiary"
        />
      </Card>
      {multi ? (
        <ConfirmedOrdersDrawer
          orders={fresh}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </>
  );
}
