import { ROUTES } from '@/lib/routes';
import { FundPartnerLogos } from '@/app/wealth/sip/_shared/fund-partner-logos';
import CancelIcon from '@/assets/images/home/fund/cancel.svg';
import FundChart from '@/assets/images/home/fund/chart.svg';
import ChevronIcon from '@/assets/images/home/fund/chevron.svg';
import DownloadIcon from '@/assets/images/home/fund/download.svg';
import FdIcon from '@/assets/images/home/fund/fd.svg';
import GoldIcon from '@/assets/images/home/fund/gold.svg';
import IncreaseIcon from '@/assets/images/home/fund/increase.svg';
import StocksIcon from '@/assets/images/home/fund/stocks.svg';
import TransactionsIcon from '@/assets/images/home/fund/transactions.svg';
import { IconButton } from '@/components/ui/button/icon-button';
import { AppPage } from '@/components/ui/page/app-page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type FC } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { CancelPlanDrawer } from './_components/cancel-plan-drawer';

function FundDetailHeader({ onHelpPress }: { onHelpPress?: () => void }) {
  return (
    <View className="w-full">
      <View className="w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8">
        <IconButton onPress={() => router.back()} variant="back" />
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          SIP details
        </Text>
        <IconButton onPress={onHelpPress} variant="help" />
      </View>
      <View className="h-px w-full bg-border-subtle" />
    </View>
  );
}

function MetaDot() {
  return <View className="h-3 w-px bg-border" />;
}

const ASSETS: {
  label: string;
  Icon: FC<SvgProps>;
  bg: string;
}[] = [
  { label: 'Stocks · 65%', Icon: StocksIcon, bg: 'rgba(62,153,0,0.1)' },
  { label: 'FD · 15%', Icon: FdIcon, bg: 'rgba(139,188,255,0.1)' },
  { label: 'Gold · 10%', Icon: GoldIcon, bg: 'rgba(245,158,11,0.1)' },
];

function StatColumn({
  label,
  value,
  align = 'start',
}: {
  label: string;
  value: string;
  align?: 'start' | 'center' | 'end';
}) {
  const alignClass =
    align === 'center'
      ? 'items-center'
      : align === 'end'
        ? 'items-end'
        : 'items-start';
  return (
    <View className={`flex-1 ${alignClass}`}>
      <Text className="text-[8px] font-mulish-bold uppercase text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-[14px] text-text-primary">
        {value}
      </Text>
    </View>
  );
}

function ActionRow({
  Icon,
  label,
  onPress,
  showDivider,
}: {
  Icon: FC<SvgProps>;
  label: string;
  onPress?: () => void;
  showDivider?: boolean;
}) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between py-space-16"
        onPress={onPress}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-space-16">
          <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
            <Icon height={16} width={16} />
          </View>
          <Text className="font-mulish-bold text-[14px] text-text-primary">
            {label}
          </Text>
        </View>
        <ChevronIcon height={18} width={18} />
      </Pressable>
      {showDivider ? <View className="h-px w-full bg-border-subtle" /> : null}
    </>
  );
}

/** Fund / SIP details page (`5723:21241`). */
export default function FundDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const fundName = (name ?? 'InstaGrowth').replace(' Fund Basket', '');
  const [cancelOpen, setCancelOpen] = useState(false);

  return (
    <AppPage
      className="bg-bg-page"
      contentClassName="gap-space-24 py-space-8"
      header={<FundDetailHeader onHelpPress={() => {}} />}
      scroll
    >
      {/* Fund summary card */}
      <View className="w-full overflow-hidden rounded-small-card border-[0.5px] border-border bg-bg-card">
        <View className="w-full gap-space-16 pt-space-16">
          <View className="w-full flex-row items-start justify-between px-space-16">
            <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
              <FundPartnerLogos size={28} />
              <View className="min-w-0 flex-1 gap-0.5">
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-primary',
                  })}
                  numberOfLines={1}
                >
                  {fundName}
                </Text>
                <View className="flex-row items-center gap-space-8">
                  <Text className="text-[12px] text-text-secondary">Stocks</Text>
                  <MetaDot />
                  <Text className="text-[12px] text-text-secondary">FD</Text>
                  <MetaDot />
                  <Text className="text-[12px] text-text-secondary">Gold</Text>
                </View>
              </View>
            </View>

            <View className="items-end gap-space-8">
              <View className="rounded-pill bg-brand-accent/10 px-space-8 py-1">
                <Text className="text-[12px] font-mulish-bold text-[#2d7100]">
                  DAILY
                </Text>
              </View>
              <View className="flex-row items-center gap-1 rounded-pill border border-border-input bg-bg-input-field px-space-12 py-1">
                <Text className="text-[12px]">🚗</Text>
                <Text className="text-[12px] text-text-primary">Car</Text>
              </View>
            </View>
          </View>

          <View className="w-full gap-0.5 px-space-16">
            <Text className="text-[10px] text-text-secondary">CURRENT VALUE</Text>
            <View className="flex-row items-baseline gap-1">
              <Text className="font-mulish-bold text-[32px] text-text-primary">
                ₹800
              </Text>
              <View className="flex-row items-center gap-1">
                <Text className="text-[12px] font-mulish-bold text-[#039855]">
                  +₹1.56
                </Text>
                <Ionicons color="#039855" name="arrow-up" size={12} />
                <Text className="text-[12px] text-[#039855]">1.22%</Text>
              </View>
            </View>
          </View>

          <FundChart height={84} width="100%" />

          <View className="h-px w-full bg-border-subtle" />

          <View className="w-full flex-row items-center justify-between px-space-16">
            <StatColumn label="Invested value" value="₹612" />
            <StatColumn align="center" label="Daily amount" value="₹200" />
            <StatColumn align="end" label="Next payment" value="2 Jun 2026" />
          </View>
        </View>

        <View className="mt-space-16 w-full items-center bg-brand-decorative px-space-24 py-space-8">
          <Text className="text-[12px] text-text-primary">
            Auto-investing ₹200 every day
          </Text>
        </View>
      </View>

      {/* This fund vs an FD */}
      <View className="w-full gap-space-16 rounded-small-card border-[0.5px] border-border-subtle bg-bg-card p-space-24">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          This fund vs an FD
        </Text>
        <View className="w-full gap-space-8">
          <View className="w-full flex-row items-center gap-space-16">
            <Text className="flex-1 text-[12px] text-text-primary">This fund</Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[92%] rounded-pill bg-brand-accent" />
            </View>
            <Text className="w-9 text-[12px] font-mulish-bold text-[#296700]">
              39.1%
            </Text>
          </View>
          <View className="w-full flex-row items-center gap-space-16">
            <Text className="flex-1 text-[12px] text-text-secondary">
              Fixed deposit
            </Text>
            <View className="h-2 w-[156px] overflow-hidden rounded-pill bg-bg-elevated">
              <View className="h-full w-[16%] bg-buttons-disabled" />
            </View>
            <Text className="w-9 text-right text-[12px] text-text-secondary">
              7%
            </Text>
          </View>
        </View>
        <Text className="text-[10px] text-text-secondary">
          Returns shown are annualized & indicative. FD rate is for comparison
          only. Past returns doesn't guarantee future returns.
        </Text>
      </View>

      {/* What's inside */}
      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          What's inside
        </Text>
        <View className="w-full gap-space-16 rounded-small-card border-[0.5px] border-border bg-bg-card p-space-16">
          <View className="w-full flex-row gap-space-8">
            {ASSETS.map(({ label, Icon, bg }) => (
              <View
                key={label}
                className="flex-1 items-center justify-center gap-space-8 rounded-small-card bg-bg-input-field p-space-8"
                style={{ opacity: 0.85 }}
              >
                <View
                  className="size-8 items-center justify-center rounded-[4px]"
                  style={{ backgroundColor: bg }}
                >
                  <Icon height={24} width={24} />
                </View>
                <Text className="text-center text-[14px] text-text-primary">
                  {label}
                </Text>
              </View>
            ))}
          </View>
          <Text className="text-[12px] text-text-secondary">
            Asset allocation is indicative & may include other asset classes too
          </Text>
        </View>
      </View>

      {/* Quick actions */}
      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Quick actions
        </Text>
        <View className="w-full flex-row gap-space-8">
          <Pressable
            accessibilityRole="button"
            className="flex-1 justify-center rounded-small-card border-[0.5px] border-border bg-bg-card p-space-16"
          >
            <View className="flex-row items-center gap-space-8">
              <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
                <IncreaseIcon height={16} width={16} />
              </View>
              <Text className="font-mulish-bold text-[16px] text-text-primary">
                Increase{'\n'}amount
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="h-20 flex-1 justify-center rounded-small-card border-[0.5px] border-border bg-bg-card p-space-16"
            onPress={() => setCancelOpen(true)}
          >
            <View className="flex-row items-center gap-space-8">
              <View className="size-9 items-center justify-center rounded-[6.5px] bg-bg-elevated">
                <CancelIcon height={16} width={16} />
              </View>
              <Text className="font-mulish-bold text-[16px] text-text-primary">
                Cancel plan
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Links */}
      <View className="w-full rounded-small-card border-[0.5px] border-border-subtle bg-bg-card px-space-16">
        <ActionRow Icon={TransactionsIcon} label="View all transactions" showDivider />
        <ActionRow Icon={DownloadIcon} label="Download investment certificate" />
      </View>

      <CancelPlanDrawer
        dailyAmount="₹200"
        nextDate="2 Jun 2026"
        onClose={() => setCancelOpen(false)}
        onContinueCancel={() => {
          setCancelOpen(false);
          router.push({
            pathname: '/home/fund/cancel/[id]',
            params: {
              id: id ?? 'sip-1',
              dailyAmount: '₹200',
              investedValue: '₹452',
              streakDays: '24',
            },
          });
        }}
        onGoHome={() => {
          setCancelOpen(false);
          router.replace(ROUTES.home);
        }}
        visible={cancelOpen}
      />
    </AppPage>
  );
}
