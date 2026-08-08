import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { HomeCarousel } from '@/components/app/home/home-carousel';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { getCreditLineProgress } from '@/lib/borrow';
import { switchHomeScreen } from '@/lib/home/home-navigation';
import { useThemeColors } from '@/lib/theme';
import {
  isActiveSipStatus,
  isDailyFrequency,
} from '@/lib/wealth/sip-order-status';
import {
  BadgeIndianRupee,
  ChevronRight,
  LockKeyhole,
  LockKeyholeOpen,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/** The same state the Borrow tab of the home nav selects. */
function openBorrow(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_CREDIT_LINE_OPENED);
  switchHomeScreen('borrow');
}

function openActivity(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_CREDIT_LINE_OPENED);
  switchHomeScreen('activity');
}

function CreditLineCard() {
  const colors = useThemeColors();
  const summaryQuery = usePortfolioSummaryQuery();
  const holdingsValue = summaryQuery.data?.currentMarketValue;
  const progress = getCreditLineProgress(holdingsValue);
  const known = holdingsValue != null;

  return (
    <Pressable
      accessibilityLabel="Get a credit line"
      accessibilityRole="button"
      className="w-full grow justify-between gap-4 rounded-small-card bg-bg-card p-4"
      onPress={openBorrow}
    >
      <View className="w-full flex-row items-center gap-4">
        <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={BadgeIndianRupee}
            size={24}
          />
        </View>
        <View className="min-w-0 flex-1 gap-0">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Get a credit line
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {progress.unlocked ? (
              'Borrow against your funds'
            ) : (
              <>
                Unlocks at{' '}
                <Text className="font-mulish">
                  {rupees(progress.threshold)}
                </Text>
              </>
            )}
          </Text>
        </View>
        <View className="flex-row items-center gap-1 rounded-pill border-[0.5px] border-brand-accent bg-brand-stepper px-2 py-0.5">
          <NativeWindLucideIcon
            className="text-text-primary"
            icon={progress.unlocked ? LockKeyholeOpen : LockKeyhole}
            size={10}
          />
          <Text className="text-mobile-tertiary-text leading-[150%] text-text-primary">
            {progress.unlocked ? 'Unlocked' : 'Locked'}
          </Text>
        </View>
      </View>

      {known ? (
        <View className="w-full gap-2">
          {/* The headline states position outright; the bar only echoes it. */}
          <View className="w-full flex-row items-end justify-between">
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
                {rupees(progress.holdingsValue)}
              </Text>
              <Text>
                {' of '}
                <Text className="font-mulish">
                  {rupees(progress.threshold)}
                </Text>
              </Text>
            </Text>
            <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-link">
              {progress.percent}%
            </Text>
          </View>

          <View
            accessibilityLabel={`${progress.percent}% of ${rupees(progress.threshold)}`}
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: progress.threshold,
              now: Math.round(progress.holdingsValue),
            }}
            className="h-2 w-full overflow-hidden rounded-pill bg-bg-icon-bg"
          >
            {/*
              `text.link` is the one green that stays high-contrast against the
              track in both themes: the light-theme accent green washes out on
              a near-white track, and the dark-theme secondary green disappears
              on a near-black one.
            */}
            <View
              className="h-full rounded-pill"
              style={{
                backgroundColor: colors.text.link,
                width: `${progress.barFraction * 100}%`,
              }}
            />
          </View>
        </View>
      ) : (
        <View className="w-full gap-2">
          <View className="h-2 w-full rounded-pill bg-bg-icon-bg" />
          <Text className="text-mobile-secondary-text leading-[150%] text-text-secondary">
            {summaryQuery.isError
              ? "We couldn't load your progress."
              : 'Loading your progress…'}
          </Text>
        </View>
      )}

      <View className="rounded-[8px] bg-brand-tint-border p-2">
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          {!known ? (
            <Text className="font-mulish-bold text-neutrals-white">
              Invest{' '}
              <Text className="font-mulish-bold">
                {rupees(progress.threshold)}
              </Text>{' '}
              in funds to unlock your credit line
            </Text>
          ) : progress.unlocked ? (
            <Text className="font-mulish-bold text-neutrals-white">
              Your credit line is unlocked — borrow against your funds without
              selling them
            </Text>
          ) : (
            <>
              <Text className="font-mulish-bold text-neutrals-white">
                Invest{' '}
              </Text>
              <Text className="font-mulish-bold text-brand-accent">
                {rupees(progress.remaining)}{' '}
              </Text>
              <Text className="font-mulish-bold text-neutrals-white">
                more to unlock your credit line
              </Text>
            </>
          )}
        </Text>
      </View>
    </Pressable>
  );
}

function DailyAutoInvestCard({ onPress }: { onPress?: () => void }) {
  const ordersQuery = useWealthOrdersQuery();
  const orders = ordersQuery.data?.data ?? [];
  const activeOrders = orders.filter((o) => isActiveSipStatus(o.status));
  const dailyTotal = activeOrders
    .filter((o) => isDailyFrequency(o.frequency))
    .reduce((sum, o) => sum + (o.sipAmount ?? 0), 0);
  const activeCount = activeOrders.length;

  return (
    <Pressable
      accessibilityLabel="Daily auto investing"
      accessibilityRole="button"
      className="w-full grow justify-between rounded-small-card bg-bg-card p-4"
      disabled={!openActivity}
      onPress={openActivity}
    >
      <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
        Daily Auto investing
      </Text>
      <View className="w-full flex-row items-center justify-between">
        <View className="flex-row items-baseline gap-2">
          <Text className="font-mulish-bold text-[2.5rem] leading-[120%] text-text-highlighted-text">
            ₹{dailyTotal.toLocaleString('en-IN')}
          </Text>
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-secondary">
            every day
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="items-center rounded-small-card bg-text-on-accent p-2">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-brand-accent">
              {activeCount}
            </Text>
            <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-brand-accent">
              ACTIVE
            </Text>
          </View>
          <NativeWindLucideIcon
            className="text-text-tertiary"
            icon={ChevronRight}
            size={16}
          />
        </View>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <Text className="font-mulish-regular-italic text-mobile-secondary-text leading-[150%] text-text-secondary">
        This is what you invest daily & doesn&apos;t include monthly & one-time
        investments.
      </Text>
    </Pressable>
  );
}

/**
 * Overview horizontal carousel (`5723:20931`).
 *
 * The daily card has no screen of its own — its figures are the SIPs already
 * listed higher up the dashboard, so the host scrolls back to that section
 * rather than opening anything.
 */
export function OverviewCarousel({
  onDailySipPress,
}: {
  onDailySipPress?: () => void;
}) {
  const slides = [
    { id: 'credit', content: <CreditLineCard /> },
    { id: 'daily', content: <DailyAutoInvestCard onPress={onDailySipPress} /> },
  ];

  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Overview
      </Text>
      <HomeCarousel slides={slides} stretch />
    </View>
  );
}
