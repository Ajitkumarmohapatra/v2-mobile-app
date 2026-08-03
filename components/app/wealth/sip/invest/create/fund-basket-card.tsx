import type { AllocationItem, FundManager } from '@/api/types/wealth';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  apportionAmount,
  toAllocationSlices,
  type AllocationSlice,
} from '@/lib/wealth/fund-allocation';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { Image, type ImageSource } from 'expo-image';
import { ExternalLink } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

const HOLDING_ICONS: Record<string, ImageSource> = {
  equity: require('@/assets/images/wealth/holding-stocks.png'),
  stocks: require('@/assets/images/wealth/holding-stocks.png'),
  fd: require('@/assets/images/wealth/holding-fd.png'),
  debt: require('@/assets/images/wealth/holding-fd.png'),
  gold: require('@/assets/images/wealth/holding-gold.png'),
};

const MANAGER_AVATAR: ImageSource = require('@/assets/images/wealth/fund-manager-avatar.png');

const TAGS = ['Withdraw Anytime', 'No Lock-In', 'No SIP missed penalty'];

export interface FundBasketCardProps {
  fundName: string;
  subtitle?: string;
  returnsLabel: string;
  allocation: AllocationItem[] | null | undefined;
  amount: number;
  /**
   * Heading over the split. Defaults to the instalment wording used while a SIP
   * is being set up; a live SIP passes what has actually been invested, and the
   * two must never read as the same thing.
   */
  amountLabel?: string;
  manager?: FundManager | null;
  recommended?: boolean;
  onPress?: () => void;
  className?: string;
}

function HoldingRow({
  slice,
  value,
}: {
  slice: AllocationSlice;
  value: number;
}) {
  const icon = HOLDING_ICONS[slice.key];

  return (
    <View className="w-full flex-row items-center justify-between py-1">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        {icon ? (
          <Image
            accessibilityIgnoresInvertColors
            contentFit="contain"
            source={icon}
            style={{ width: 20, height: 20, borderRadius: 6 }}
          />
        ) : (
          <View
            className="size-8 rounded-[6px]"
            style={{ backgroundColor: `${slice.color}33` }}
          />
        )}
        <Text
          className="font-mulish text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {slice.label}
        </Text>
      </View>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        {formatSipAmount(value)}
      </Text>
    </View>
  );
}

/** The single recommended fund, shown as a basket-style card (`5126:29916`). */
export function FundBasketCard({
  fundName,
  subtitle = 'A SEBI Regulated Fund',
  returnsLabel,
  allocation,
  amount,
  amountLabel,
  manager,
  recommended = false,
  onPress,
  className,
}: FundBasketCardProps) {
  const slices = toAllocationSlices(allocation).sort(
    (a, b) => b.percent - a.percent,
  );
  const values = apportionAmount(slices, amount);

  return (
    <View className={cn('w-full', recommended && 'pt-space-8', className)}>
      {recommended ? (
        <View className="absolute left-0 right-0 top-0 z-10 items-center">
          <View className="rounded-b-[8px] rounded-t-[4px] bg-brand-secondary px-space-12 py-0.5">
            <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-neutrals-white">
              Best for you
            </Text>
          </View>
        </View>
      ) : null}

      <Pressable
        accessibilityHint="Opens this fund's details"
        accessibilityRole="button"
        className="w-full gap-space-16 rounded-small-card border border-brand-secondary bg-bg-card p-space-16"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="w-full flex-row items-center gap-space-8">
          <FundLogo fundName={fundName} size="xl" />
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-3">
              <Text
                className={cn(
                  'font-mulish-bold min-w-0 shrink text-mobile-body-text leading-[150%] text-brand-secondary underline',
                )}
              >
                {fundName}
              </Text>
              <NativeWindLucideIcon
                className="text-brand-secondary"
                icon={ExternalLink}
                size={20}
              />
            </View>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {subtitle}
            </Text>
          </View>
        </View>

        <View className="w-full flex-row items-center justify-between rounded-input bg-bg-page px-space-12 py-space-8">
          <Text
            className={cn(
              'font-mulish text-mobile-body-text leading-[150%] text-text-secondary',
            )}
          >
            Historical Returns
          </Text>
          {/*
            `returnsLabel` is the `~15% p.a.*` headline — the one figure the
            app keeps in Helvetica, so it is not wrapped in `Numerals`.
          */}
          <Text
            className={cn(
              'font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-highlighted-text',
            )}
          >
            {returnsLabel}
          </Text>
        </View>
        {slices.length ? (
          <View className="w-full gap-space-12">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
              <Numerals className="font-mulish-bold">
                {amountLabel ?? `Where your ${formatSipAmount(amount)} goes`}
              </Numerals>
            </Text>
            <View className="gap-space-12">
              {slices.map((slice, index) => (
                <HoldingRow
                  key={slice.key}
                  slice={slice}
                  value={values[index]}
                />
              ))}
            </View>
          </View>
        ) : null}

        {manager?.name ? (
          <View className="w-full flex-row items-center gap-space-8">
            <Image
              accessibilityIgnoresInvertColors
              contentFit="cover"
              source={MANAGER_AVATAR}
              style={{ width: 32, height: 32, borderRadius: 16 }}
            />
            <View className="min-w-0 flex-1">
              <Text
                className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary"
                numberOfLines={1}
              >
                Managed by {manager.name}
              </Text>
              {manager.bio ? (
                <Text
                  className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
                  numberOfLines={2}
                >
                  {manager.bio}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <View className="w-full flex-row flex-wrap items-center justify-between gap-y-2">
          {TAGS.map((tag) => (
            <View
              key={tag}
              className="rounded-pill border-[0.5px] border-brand-secondary bg-bg-page px-space-8 py-1"
            >
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
                {tag}
              </Text>
            </View>
          ))}
        </View>
      </Pressable>
    </View>
  );
}
