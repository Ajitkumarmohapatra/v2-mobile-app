import {
  History,
  Plus,
  WalletCards,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { resetSipDraftForNewOrder } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';

type QuickAction = {
  id: 'withdraw' | 'transactions' | 'invest';
  label: string;
  Icon: LucideIcon;
};

const QUICK_ACTIONS: QuickAction[] = [
  { id: 'withdraw', label: 'Withdraw', Icon: WalletCards },
  { id: 'transactions', label: 'Transactions', Icon: History },
  { id: 'invest', label: 'Invest more', Icon: Plus },
];

function handleAction(id: QuickAction['id']): void {
  if (id === 'invest') {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
      source_is_primary: false,
    });
    resetSipDraftForNewOrder();
    router.push(href(AppRoute.SipInvestCreate));
    return;
  }
  if (id === 'withdraw') {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_WITHDRAW_OPENED);
    router.push(href(AppRoute.HomeWithdraw));
    return;
  }
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED);
  router.push(href(AppRoute.WealthTransactions));
}

/** Quick access icon row (`5723:20912`). */
export function QuickAccessRow() {
  return (
    <View className="w-full gap-space-8">
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        Quick access
      </Text>

      <View className="flex-row items-start justify-between px-space-24">
        {QUICK_ACTIONS.map(({ id, label, Icon }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            className="items-center gap-1"
            onPress={() => handleAction(id)}
          >
            <View className="size-[54px] items-center justify-center rounded-full bg-brand-accent">
              <NativeWindLucideIcon
                className="text-brand-secondary"
                icon={Icon}
                size={25}
              />
            </View>
            <Text className="font-helvetica-bold text-[10px] text-text-primary">
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
