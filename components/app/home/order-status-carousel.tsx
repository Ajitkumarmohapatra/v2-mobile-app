import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { ConfirmBanner } from '@/components/app/home/confirm-banner';
import {
  HomeCarousel,
  type CarouselSlide,
} from '@/components/app/home/home-carousel';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { homeRoute, sipDetailsRoute } from '@/lib/routes';
import { useActiveTheme } from '@/lib/theme';
import { growMoney, isFreshOrder } from '@/lib/wealth/grow-dashboard-model';
import { isPendingSipStatus } from '@/lib/wealth/sip-order-status';
import { router } from 'expo-router';
import { Clock, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const PENDING_LABEL: Record<string, string> = {
  amount_selected: 'Add a bank account',
  bank_linked: 'Complete your setup',
  mandate_pending: 'Waiting for bank approval',
  consent_pending: 'Complete verification',
  consent_verified: 'Activating your SIP',
  awaiting_kyc_approval: 'Waiting for KYC approval',
  payment_pending: 'Complete your payment',
};

const FREQUENCY_UNIT: Record<string, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  yearly: 'year',
};

export function OrderStatusCarousel({
  orders,
}: {
  orders: readonly InvestmentOrderListItem[];
}) {
  const theme = useActiveTheme();
  const palette =
    theme === 'dark'
      ? {
          background: '#2B2113',
          border: '#805A20',
          iconBackground: '#4A3213',
          icon: '#FFBD59',
          text: '#F1C78A',
          closeBackground: '#3D2D19',
        }
      : {
          background: '#FFF5E3',
          border: '#FFC66B',
          iconBackground: '#FFE2AD',
          icon: '#B56800',
          text: '#75480E',
          closeBackground: '#F8E7C8',
        };
  const [dismissedOrderStatuses, setDismissedOrderStatuses] = useState<
    ReadonlySet<string>
  >(new Set());
  const slides: CarouselSlide[] = [];
  const seenOrderIds = new Set<string>();
  for (const order of orders) {
    if (!order.id?.trim() || seenOrderIds.has(order.id)) continue;
    seenOrderIds.add(order.id);
    const orderStatus = order.status.trim().toLowerCase();
    const dismissalKey = `${order.id}:${orderStatus}`;
    if (
      !isPendingSipStatus(orderStatus) ||
      dismissedOrderStatuses.has(dismissalKey)
    ) {
      continue;
    }
    const frequency = order.frequency?.trim().toLowerCase() || 'daily';
    const cadence = frequency.charAt(0).toUpperCase() + frequency.slice(1);
    const title = order.systematic
      ? `${cadence} SIP not started yet`
      : 'One-time order not completed yet';
    const unit = FREQUENCY_UNIT[frequency];
    const amount = `${growMoney(order.sipAmount)}${order.systematic ? (unit ? `/${unit}` : ` ${frequency}`) : ' one-time'}`;
    const statusLabel =
      orderStatus === 'consent_verified' && !order.systematic
        ? 'Complete your payment'
        : PENDING_LABEL[orderStatus];
    slides.push({
      id: order.id,
      content: (
        <View
          className="relative w-full flex-row items-center rounded-xl border p-4"
          style={{
            backgroundColor: palette.background,
            borderColor: palette.border,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${amount}. ${statusLabel}`}
            className="min-w-0 flex-1 flex-row items-center gap-3 pr-8 active:opacity-70"
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.HOME_PENDING_ORDER_OPENED, {
                order_status: orderStatus,
                systematic: order.systematic,
                frequency,
                source: 'dashboard',
              });
              router.push(
                sipDetailsRoute(order.id, { returnTo: homeRoute('invest') }),
              );
            }}
          >
            <View
              className="size-10 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: palette.iconBackground }}
            >
              <NativeWindLucideIcon
                icon={Clock}
                size={22}
                color={palette.icon}
              />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
                {title}
              </Text>
              <Text
                className="font-mulish text-mobile-secondary-text leading-[150%]"
                style={{ color: palette.text }}
              >
                <Numerals>{`${amount} · ${statusLabel}`}</Numerals>
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${title}`}
            hitSlop={8}
            className="absolute right-3 top-3 size-8 items-center justify-center rounded-full"
            style={{ backgroundColor: palette.closeBackground }}
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.HOME_PENDING_ORDER_DISMISSED, {
                order_status: orderStatus,
                systematic: order.systematic,
                frequency,
                source: 'dashboard',
              });
              setDismissedOrderStatuses(
                (current) => new Set([...current, dismissalKey]),
              );
            }}
          >
            <NativeWindLucideIcon icon={X} size={18} color={palette.icon} />
          </Pressable>
        </View>
      ),
    });
  }
  if (orders.some(isFreshOrder))
    slides.push({
      id: 'confirmed-orders',
      content: <ConfirmBanner orders={orders} />,
    });
  if (!slides.length) return null;
  if (slides.length === 1) return slides[0].content;
  return (
    <HomeCarousel
      key={slides.map((slide) => slide.id).join('|')}
      slides={slides}
      gap={12}
      peek={20}
    />
  );
}
