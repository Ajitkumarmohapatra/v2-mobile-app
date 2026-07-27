import { ChevronRight, TrendingUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

export type HomeSipStatusTone = 'success' | 'warning' | 'danger' | 'muted';

export type HomeSipItem = {
  id: string;
  name: string;
  amount: string;
  cadence: string;
  value?: string;
  returns?: string;
  /** Per-order status chip. Omitted when the SIP is simply live. */
  status?: { label: string; tone: HomeSipStatusTone };
};

const STATUS_CHIP: Record<HomeSipStatusTone, { box: string; text: string }> = {
  warning: { box: 'bg-semantic-warn-bg', text: 'text-semantic-warning' },
  success: { box: 'bg-semantic-succ-bg', text: 'text-semantic-success' },
  danger: { box: 'bg-semantic-error-bg', text: 'text-semantic-error' },
  muted: { box: 'bg-bg-chip', text: 'text-text-secondary' },
};

function MetaDivider() {
  return <View className="h-3 w-px bg-border" />;
}

export function SipBasketCard({
  item,
  showChevron = false,
  className,
  onPress,
}: {
  item: HomeSipItem;
  showChevron?: boolean;
  className?: string;
  onPress?: () => void;
}) {
  const chip = item.status ? STATUS_CHIP[item.status.tone] : null;

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'w-full flex-row items-center gap-space-8 bg-bg-card p-space-12',
        className,
      )}
      disabled={!onPress}
      onPress={onPress}
    >
      <FundPartnerLogos size={16} />

      <View className="min-w-0 flex-1 gap-0.5">
        <View className="w-full flex-row items-center justify-between gap-space-8">
          <Text
            className={cn(
              'min-w-0 flex-1 font-mulish-bold',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              }),
            )}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          {item.value ? (
            <Text
              className={cn(
                'font-mulish-bold',
                textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                }),
              )}
            >
              {item.value}
            </Text>
          ) : null}
        </View>

        <View className="w-full flex-row items-center justify-between">
          <View className="flex-row items-center gap-space-8">
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {item.amount}
            </Text>
            <MetaDivider />
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {item.cadence}
            </Text>
            {item.status && chip ? (
              <>
                <MetaDivider />
                <View className={cn('rounded-small-card px-space-8', chip.box)}>
                  <Text className={cn('text-[8px]', chip.text)}>
                    {item.status.label}
                  </Text>
                </View>
              </>
            ) : null}
          </View>

          {item.returns ? (
            <View className="flex-row items-center gap-1 rounded-[20px] bg-bg-page px-1 py-0.5">
              <NativeWindLucideIcon
                className="text-brand-decorative"
                icon={TrendingUp}
                size={10}
              />
              <Text className="text-[10px] text-brand-decorative">
                {item.returns}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {showChevron ? (
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={ChevronRight}
          size={18}
        />
      ) : null}
    </Pressable>
  );
}
