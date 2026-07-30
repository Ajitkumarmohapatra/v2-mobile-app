import {
  usePortfolioAllocationQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { getCreditLineProgress } from '@/lib/borrow';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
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
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import {
  AllocationDonut,
  allocationColor,
} from '@/components/app/home/allocation-donut';
import { HomeCarousel } from '@/components/app/home/home-carousel';

function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/**
 * One bar, one number pair, one next step.
 *
 * The earlier version split the fill into "You invested" / "To unlock" with a
 * midpoint tick and a two-swatch legend, which made the reader work out their
 * position from three sources. Progress now reads off the fill alone, with the
 * exact figures spelled out above it.
 */
function CreditLineCard() {
  const colors = useThemeColors();
  const summaryQuery = usePortfolioSummaryQuery();
  const holdingsValue = summaryQuery.data?.currentMarketValue;
  const progress = getCreditLineProgress(holdingsValue);
  // Without a portfolio figure the bar would claim ₹0 invested, which is a
  // statement about the user's money we have not earned the right to make.
  const known = holdingsValue != null;

  return (
    <View
      className="w-full justify-between gap-space-16 rounded-small-card bg-bg-card p-space-16"
      style={{ flexGrow: 1 }}
    >
      <View className="w-full flex-row items-center gap-space-16">
        <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={BadgeIndianRupee}
            size={24}
          />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Get a credit line
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {progress.unlocked
              ? 'Borrow against your funds'
              : `Unlocks at ${rupees(progress.threshold)}`}
          </Text>
        </View>
        <View className="flex-row items-center gap-1 rounded-pill border-[0.5px] border-brand-accent bg-brand-stepper px-1 py-0.5">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={progress.unlocked ? LockKeyholeOpen : LockKeyhole}
            size={10}
          />
          <Text className="text-[10px] leading-[100%] text-text-primary">
            {progress.unlocked ? 'Unlocked' : 'Locked'}
          </Text>
        </View>
      </View>

      {known ? (
        <View className="w-full gap-space-8">
          {/* The headline states position outright; the bar only echoes it. */}
          <View className="w-full flex-row items-end justify-between">
            <Text className="text-[12px] leading-[100%] text-text-secondary">
              <Text className="font-helvetica-bold text-[16px] leading-[100%] text-text-primary">
                {rupees(progress.holdingsValue)}
              </Text>
              <Text> of {rupees(progress.threshold)}</Text>
            </Text>
            <Text className="font-helvetica-bold text-[12px] leading-[100%] text-text-link">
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
        <View className="w-full gap-space-8">
          <View className="h-2 w-full rounded-pill bg-bg-icon-bg" />
          <Text className="text-[12px] leading-[100%] text-text-secondary">
            {summaryQuery.isError
              ? "We couldn't load your progress."
              : 'Loading your progress…'}
          </Text>
        </View>
      )}

      <View className="rounded-[8px] bg-brand-tint-border p-space-8">
        <Text className="text-[10px] leading-[100%] text-text-secondary">
          {!known ? (
            <Text className="font-helvetica-bold text-neutrals-white">
              Invest {rupees(progress.threshold)} in funds to unlock your credit
              line
            </Text>
          ) : progress.unlocked ? (
            <Text className="font-helvetica-bold text-neutrals-white">
              Your credit line is unlocked — borrow against your funds without
              selling them
            </Text>
          ) : (
            <>
              <Text className="font-helvetica-bold text-neutrals-white">
                Invest{' '}
              </Text>
              <Text className="font-helvetica-bold text-brand-accent">
                {rupees(progress.remaining)}{' '}
              </Text>
              <Text className="font-helvetica-bold text-neutrals-white">
                more to unlock your credit line
              </Text>
            </>
          )}
        </Text>
      </View>
    </View>
  );
}

function DailyAutoInvestCard() {
  const ordersQuery = useWealthOrdersQuery();
  const orders = ordersQuery.data?.data ?? [];
  const activeOrders = orders.filter((o) => isActiveSipStatus(o.status));
  const dailyTotal = activeOrders
    .filter((o) => isDailyFrequency(o.frequency))
    .reduce((sum, o) => sum + (o.sipAmount ?? 0), 0);
  const activeCount = activeOrders.length;

  return (
    <View
      className="w-full justify-between rounded-small-card bg-bg-card p-space-16"
      style={{ flexGrow: 1 }}
    >
      <Text
        className="font-helvetica-bold uppercase text-text-secondary"
        style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 10 }}
      >
        Daily auto invest
      </Text>

      <View className="w-full flex-row items-center justify-between">
        <View className="flex-row items-baseline gap-[7px]">
          <Text
            className="text-text-highlighted-text"
            style={{
              fontFamily: fontFamilies.helvetica.bold,
              fontSize: 39,
              lineHeight: 39,
            }}
          >
            ₹{dailyTotal.toLocaleString('en-IN')}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-secondary',
            })}
          >
            every day
          </Text>
        </View>

        <View className="flex-row items-center gap-space-8">
          <View className="items-center rounded-small-card bg-text-on-accent px-[10px] py-1.5">
            <Text className="font-helvetica-bold text-[16px] leading-[100%] text-brand-accent">
              {activeCount}
            </Text>
            <Text
              className="font-helvetica-bold uppercase text-brand-accent"
              style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 10 }}
            >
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

      <Text
        className="font-helvetica-regular-italic text-text-secondary"
        style={{ fontSize: 12, lineHeight: 12 }}
      >
        This is what you invest daily & doesn&apos;t include monthly & one-time
        investments.
      </Text>
    </View>
  );
}

function AllocationCard() {
  const allocationQuery = usePortfolioAllocationQuery();
  const items = useMemo(
    () =>
      (allocationQuery.data?.allocation ?? []).map((item) => ({
        ...item,
        color: allocationColor(item.label),
      })),
    [allocationQuery.data],
  );
  const typesCount = allocationQuery.data?.typesCount ?? items.length;

  return (
    <View
      className="gap-space-20 w-full rounded-small-card bg-bg-card p-space-16"
      style={{ flexGrow: 1 }}
    >
      <View className="gap-1">
        <Text
          className="font-helvetica-bold uppercase text-text-secondary"
          style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 10 }}
        >
          ALLOCATION
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          What you own - broken down by asset type
        </Text>
      </View>

      <View className="w-full flex-row items-center gap-space-24">
        <View className="size-[100px] items-center justify-center">
          <AllocationDonut items={items} />
          <View className="absolute items-center">
            <Text
              className={textStyleClassName(mobileTextStyles.h2, {
                colorClass: 'text-text-primary',
              })}
            >
              {typesCount}
            </Text>
            <Text className="font-helvetica-bold text-[10px] leading-[100%] text-text-secondary">
              TYPES
            </Text>
          </View>
        </View>

        <View className="min-w-0 flex-1 gap-space-12">
          {items.map((item) => (
            <View
              key={item.label}
              className="w-full flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-space-8">
                <View
                  className="size-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <Text
                  className={textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-text-secondary',
                  })}
                >
                  {item.label}
                </Text>
              </View>
              <Text
                className={cn(
                  'font-helvetica-bold',
                  textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-text-primary',
                  }),
                )}
              >
                {item.percent}%
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const OVERVIEW_SLIDES = [
  { id: 'credit', content: <CreditLineCard /> },
  { id: 'daily', content: <DailyAutoInvestCard /> },
  { id: 'allocation', content: <AllocationCard /> },
];

/** Overview horizontal carousel (`5723:20931`). */
export function OverviewCarousel() {
  return (
    <View className="w-full gap-space-8">
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        Overview
      </Text>

      <HomeCarousel slides={OVERVIEW_SLIDES} stretch />
    </View>
  );
}
