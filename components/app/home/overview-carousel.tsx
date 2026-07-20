import {
  usePortfolioAllocationQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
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
} from 'lucide-react-native';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import {
  AllocationDonut,
  allocationColor,
} from '@/components/app/home/allocation-donut';
import { HomeCarousel } from '@/components/app/home/home-carousel';

function CreditLineCard() {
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
            Unlocks at ₹25,000
          </Text>
        </View>
        <View className="flex-row items-center gap-1 rounded-pill border-[0.5px] border-brand-accent bg-brand-stepper px-1 py-0.5">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={LockKeyhole}
            size={10}
          />
          <Text className="text-[10px] text-text-primary">Locked</Text>
        </View>
      </View>

      <View className="w-full gap-space-8">
        <View className="h-2 w-full overflow-hidden rounded-pill bg-neutrals-white/10">
          <View className="h-full w-[44%] flex-row">
            <View className="h-full flex-1 bg-brand-secondary" />
            <View className="h-full flex-1 bg-brand-accent" />
          </View>
        </View>
        <View className="w-full flex-row justify-between">
          <Text className="text-[10px] text-text-secondary">₹0</Text>
          <Text className="text-[10px] text-text-secondary">₹12,500</Text>
          <Text className="font-mulish-bold text-[10px] text-text-link">
            ₹25,000
          </Text>
        </View>
        <View className="flex-row gap-space-16">
          <View className="flex-row items-center gap-1.5">
            <View className="size-2 rounded-[2px] bg-brand-secondary" />
            <Text className="text-[12px] text-text-secondary">
              You invested
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="size-2 rounded-[2px] bg-brand-accent" />
            <Text className="text-[12px] text-text-secondary">
              To unlock credit line
            </Text>
          </View>
        </View>
      </View>

      <View className="rounded-[8px] bg-brand-tint-border p-space-8">
        <Text className="text-[10px] text-text-secondary">
          <Text className="font-mulish-bold text-neutrals-white">
            50% there. Invest{' '}
          </Text>
          <Text className="font-mulish-bold text-brand-accent">₹12,500 </Text>
          <Text className="font-mulish-bold text-neutrals-white">
            more to unlock your credit line
          </Text>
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
        className="font-mulish-bold uppercase text-text-secondary"
        style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 15 }}
      >
        Daily auto invest
      </Text>

      <View className="w-full flex-row items-center justify-between">
        <View className="flex-row items-baseline gap-[7px]">
          <Text
            className="text-text-highlighted-text"
            style={{
              fontFamily: fontFamilies.denton.bold,
              fontSize: 39,
              lineHeight: 46.8,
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
            <Text className="font-mulish-bold text-[16px] text-brand-accent">
              {activeCount}
            </Text>
            <Text
              className="font-mulish-bold uppercase text-brand-accent"
              style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 15 }}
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
        className="italic text-text-secondary"
        style={{ fontSize: 12, lineHeight: 18 }}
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
          className="font-mulish-bold uppercase text-text-secondary"
          style={{ fontSize: 10, letterSpacing: 2.5, lineHeight: 15 }}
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
            <Text className="font-mulish-bold text-[10px] text-text-secondary">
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
                  'font-mulish-bold',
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
