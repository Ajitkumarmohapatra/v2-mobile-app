import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import {
  SipActiveRow,
  SipRowDivider,
} from '@/components/app/home/sip-active-row';
import { type HomeSipItem } from '@/components/app/home/sip-basket-card';
import { SipSetupCard } from '@/components/app/home/sip-setup-card';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { AppRoute, href } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Fragment } from 'react';
import { Text, View } from 'react-native';

/** How many live SIPs the dashboard lists before deferring to the full list. */
const MAX_ACTIVE_ROWS = 3;

function ListLabel({ label, total }: { label: string; total: number }) {
  return (
    <View className="w-full flex-row items-center gap-2">
      <Text
        className="shrink-0 font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="h-px flex-1 bg-border-strong" />
      <Text
        className="shrink-0 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
        numberOfLines={1}
      >
        {total} total
      </Text>
    </View>
  );
}

function NoInvestments() {
  return (
    <View className="w-full gap-4">
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        You haven&apos;t started investing yet.
      </Text>
      <Button
        onPress={() => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
            source_is_empty_state: true,
          });
          startNewSip();
        }}
      >
        Invest Now
      </Button>
    </View>
  );
}

export function InvestmentsSection({
  pending,
  active,
  ordersUnavailable,
  onPressSip,
  orders,
}: {
  pending: HomeSipItem[];
  active: HomeSipItem[];
  orders: readonly InvestmentOrderListItem[];
  ordersUnavailable?: boolean;
  onPressSip: (item: HomeSipItem, isPending: boolean) => void;
}) {
  const activeCount = active.length;
  const visibleActive = active.slice(0, MAX_ACTIVE_ROWS);
  const isEmpty = !pending.length && !activeCount;

  return (
    <Card
      className="w-full rounded-xl border-[0.5px] border-border bg-bg-card px-4 py-3"
      contentClassName="w-full gap-4"
    >
      <View className="w-full items-center gap-1">
        <View className="w-full flex-row items-center justify-between gap-2">
          <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Your investments
          </Text>
        </View>
        {pending.length ? (
          <View className="w-full gap-1">
            {pending.map((item, index) => (
              <Fragment key={item.id}>
                {index ? <SipRowDivider /> : null}
                <SipSetupCard
                  item={item}
                  variant="row"
                  onPress={() => onPressSip(item, true)}
                />
              </Fragment>
            ))}
          </View>
        ) : null}
      </View>

      {active.length ? (
        <View className="w-full gap-1">
          <ListLabel
            label={
              active.some((item) => item.status?.label === 'Not collecting')
                ? 'Investments'
                : 'Active'
            }
            total={activeCount}
          />
          {visibleActive.map((sip, index) => (
            <Fragment key={sip.id}>
              {index ? <SipRowDivider /> : null}
              <SipActiveRow item={sip} onPress={() => onPressSip(sip, false)} />
            </Fragment>
          ))}
        </View>
      ) : null}
      {orders.length ? (
        <Button
          size="md"
          variant="secondary"
          iconPosition="right"
          icon={ChevronRight}
          widthStyle="fill"
          className="rounded-xl"
          onPress={() => router.push(href(AppRoute.WealthSipList))}
        >
          View all investments
        </Button>
      ) : null}
      {isEmpty && !ordersUnavailable ? <NoInvestments /> : null}
    </Card>
  );
}
