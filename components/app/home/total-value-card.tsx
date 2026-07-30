import {
  ChevronRight,
  Clock3,
  Flame,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';

/** Shown in place of a figure the summary has not supplied. */
const UNKNOWN = '—';

const rupees = (value: number | null | undefined): string =>
  value == null ? UNKNOWN : `₹${Math.round(value).toLocaleString('en-IN')}`;

/** Portfolio total value card (`5723:20691`). */
export function TotalValueCard({
  totalValue,
  returns,
  returnsPercentage,
  pendingAmount,
}: {
  totalValue?: number | null;
  returns?: number | null;
  returnsPercentage?: number | null;
  pendingAmount?: number | null;
}) {
  // Defaulting these to zero would state that the portfolio is worth ₹0 when
  // the summary simply failed to load. Unknown and zero are different facts.
  const hasReturns = returns != null && returnsPercentage != null;
  const isPositive = (returns ?? 0) >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;

  return (
    <View className="relative w-full gap-space-16 overflow-hidden rounded-small-card bg-brand-secondary px-space-12 py-space-16">
      <View
        className="absolute bottom-0 top-0 justify-center opacity-15"
        pointerEvents="none"
        style={{ left: '62%', width: 118, transform: [{ rotate: '-11deg' }] }}
      >
        <NativeWindLucideIcon
          className="text-brand-accent"
          icon={Zap}
          size={118}
          strokeWidth={1.2}
        />
      </View>

      <View className="w-full">
        <View className="w-full flex-row items-start justify-between">
          <View className="min-w-0 flex-1">
            <Text
              className="font-helvetica-heavy uppercase text-bg-card"
              style={{ fontSize: 8, letterSpacing: 2.5, lineHeight: 8 }}
            >
              TOTAL VALUE
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.h1Numbers, {
                colorClass: 'text-bg-card',
              })}
            >
              {rupees(totalValue)}
            </Text>
          </View>

          <View className="flex-row items-center gap-1 rounded-[16px] border-[0.5px] border-brand-decorative bg-neutrals-white/75 px-space-8 py-0.5">
            <NativeWindLucideIcon
              className="text-brand-secondary"
              icon={Flame}
              size={10}
            />
            <Text className="font-helvetica-bold text-[10px] leading-[100%] text-brand-secondary">
              28 days
            </Text>
          </View>
        </View>

        <View className="mt-0 flex-row items-center gap-1 self-start rounded-[22px] bg-neutrals-white/75 px-1 py-0.5">
          {/*
            No trend arrow when the figures are unknown — an arrow asserts a
            direction we cannot know.
          */}
          {hasReturns ? (
            <NativeWindLucideIcon
              className={
                isPositive ? 'text-brand-decorative' : 'text-semantic-error'
              }
              icon={TrendIcon}
              size={9}
            />
          ) : null}
          <Text
            className={
              hasReturns && !isPositive
                ? 'font-helvetica-bold text-[8px] leading-[100%] text-semantic-error'
                : 'font-helvetica-bold text-[8px] leading-[100%] text-brand-decorative'
            }
          >
            {hasReturns
              ? `${isPositive ? '+' : '-'} ₹${Math.abs(Math.round(returns)).toLocaleString('en-IN')} (${returnsPercentage.toFixed(2)}%)`
              : UNKNOWN}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between rounded-small-card bg-neutrals-white/75 px-space-8 py-1"
        onPress={() => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED, {
            source_is_upcoming_payments: true,
          });
          router.push(href(AppRoute.WealthTransactions));
        }}
      >
        <View className="flex-row items-center gap-1">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={Clock3}
            size={10}
          />
          <Text className="font-helvetica-bold text-[10px] leading-[100%] text-brand-secondary">
            Recent upcoming payments
          </Text>
        </View>
        <View className="flex-row items-center gap-space-8">
          <Text className="font-helvetica-bold text-[10px] leading-[100%] text-brand-secondary">
            {rupees(pendingAmount)}
          </Text>
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={ChevronRight}
            size={10}
          />
        </View>
      </Pressable>
    </View>
  );
}
