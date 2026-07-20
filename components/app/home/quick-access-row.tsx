import InvestIcon from '@/assets/images/home/quick/invest.svg';
import TransactionsIcon from '@/assets/images/home/quick/transactions.svg';
import WithdrawIcon from '@/assets/images/home/quick/withdraw.svg';
import { AppRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import type { FC } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';

type QuickAction = {
  id: string;
  label: string;
  Icon: FC<SvgProps>;
  width: number;
  height: number;
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'withdraw',
    label: 'Withdraw',
    Icon: WithdrawIcon,
    width: 29,
    height: 24,
  },
  {
    id: 'transactions',
    label: 'Transactions',
    Icon: TransactionsIcon,
    width: 24,
    height: 24,
  },
  {
    id: 'invest',
    label: 'Invest more',
    Icon: InvestIcon,
    width: 24,
    height: 24,
  },
];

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
        {QUICK_ACTIONS.map(({ id, label, Icon, width, height }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            className="items-center gap-1"
            onPress={() => {
              if (id === 'invest') {
                router.push(href(AppRoute.SipInvestCreate));
              } else if (id === 'withdraw') {
                router.push(href(AppRoute.HomeWithdraw));
              }
            }}
          >
            <View className="size-[54px] items-center justify-center rounded-full bg-brand-accent">
              <Icon height={height} width={width} />
            </View>
            <Text className="font-mulish-bold text-[10px] text-text-primary">
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
