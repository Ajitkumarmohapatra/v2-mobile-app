import BestForYouTag from '@/assets/images/best-for-you.svg';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Image, type ImageSource } from 'expo-image';
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  ExternalLink,
  Gem,
  Landmark,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

const FUND_MANAGER_AVATAR = require('@/assets/images/wealth/fund-manager-avatar.png');

export interface BasketAllocation {
  label: string;
  tintClassName?: string;
}

export interface BasketAllocationSegment {
  flex: number;
  colorClassName: string;
  roundedLeft?: boolean;
  roundedRight?: boolean;
}

export interface BasketHolding {
  label: string;
  amount: string;
  icon: LucideIcon;
  tintClassName: string;
  iconRotate?: boolean;
}

export type BasketCardVariant = 'featured' | 'compact' | 'fund' | 'sip';

export interface BasketCardProps extends Omit<PressableProps, 'children'> {
  variant?: BasketCardVariant;
  title: string;
  returns: string;
  returnsSuffix?: string;
  allocations?: BasketAllocation[];
  allocationSegments?: BasketAllocationSegment[];
  holdings?: BasketHolding[];
  amountLabel?: string;
  managerName?: string;
  managerBio?: string;
  managerAvatarSource?: ImageSource;
  tags?: string[];
  disclaimer?: string;
  showPopularTag?: boolean;
  exploreLabel?: string;
  subtitle?: string;
  onExplorePress?: () => void;
  className?: string;
  leading?: ReactNode;
}

const defaultSipSegments: BasketAllocationSegment[] = [
  { flex: 66, colorClassName: 'bg-[#d3e1f5]', roundedLeft: true },
  { flex: 198, colorClassName: 'bg-[#e1fcf3]' },
  { flex: 62, colorClassName: 'bg-[#fef5e7]', roundedRight: true },
];

const defaultSipHoldings: BasketHolding[] = [
  {
    label: 'Stocks',
    amount: '₹114',
    icon: ChartNoAxesColumnIncreasing,
    tintClassName: 'bg-[#e1fcf3]',
    iconRotate: true,
  },
  {
    label: 'FD',
    amount: '₹22',
    icon: Landmark,
    tintClassName: 'bg-[#d3e1f5]',
  },
  {
    label: 'Gold',
    amount: '₹15',
    icon: Gem,
    tintClassName: 'bg-[#fef5e7]',
  },
];

function HoldingRow({ holding }: { holding: BasketHolding }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <View className="flex-row items-center gap-1">
        <View
          className={cn(
            'size-[26px] items-center justify-center rounded-[4px] p-1',
            holding.tintClassName,
          )}
        >
          <View
            style={
              holding.iconRotate
                ? { transform: [{ rotate: '180deg' }] }
                : undefined
            }
          >
            <NativeWindLucideIcon
              className="text-text-secondary"
              icon={holding.icon}
              size={18}
            />
          </View>
        </View>
        <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-tertiary">
          {holding.label}
        </Text>
      </View>
      <Text
        className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-primary"
        style={{ fontWeight: '700' }}
      >
        {holding.amount}
      </Text>
    </View>
  );
}

/** App component — SIP basket card (`5126:29916`), built on library `CardPressable`. */
export function BasketCard({
  variant = 'featured',
  title,
  returns,
  returnsSuffix = 'p.a.* returns',
  allocations = [],
  allocationSegments = defaultSipSegments,
  holdings = defaultSipHoldings,
  amountLabel = 'Where your ₹151 goes',
  managerName = 'Managed by Diljeet Dosanjh',
  managerBio = '30+ yrs experience, managing ₹80,000 Cr · ICICI Pru Fund',
  managerAvatarSource = FUND_MANAGER_AVATAR,
  tags = ['Withdraw Anytime', 'No Lock-In', 'No SIP missed penalty'],
  disclaimer,
  showPopularTag = false,
  exploreLabel = 'Explore funds',
  subtitle = 'A SEBI Regulated Fund',
  onExplorePress,
  className,
  leading,
  onPress,
  ...pressableProps
}: BasketCardProps) {
  // A pale fixed shadow glows against the dark canvas; follow the theme.
  const shadowColour = useThemeColors().border.subtle;
  const isCompact = variant === 'compact' || variant === 'fund';
  const isSip = variant === 'sip';

  if (isSip) {
    return (
      <Pressable
        accessibilityRole="button"
        className={cn(
          'w-full gap-4 overflow-hidden rounded-small-card border border-brand-secondary bg-bg-card px-2 py-4',
          className,
        )}
        onPress={onPress}
        style={{
          shadowColor: shadowColour,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 1,
          shadowRadius: 4,
          elevation: 2,
        }}
        {...pressableProps}
      >
        <View className="w-full flex-row items-center">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            {leading ?? <FundLogo fundName={title} size="lg" />}
            <View className="min-w-0 flex-1">
              <View className="flex-row items-center gap-1">
                <Text
                  className={cn(
                    'underline',
                    'font-mulish text-mobile-body-text leading-[150%] text-brand-secondary',
                  )}
                  style={{ fontWeight: '700' }}
                >
                  {title}
                </Text>
                <NativeWindLucideIcon
                  className="text-brand-secondary"
                  icon={ExternalLink}
                  size={12}
                />
              </View>
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-heading">
                {subtitle}
              </Text>
            </View>
          </View>
        </View>

        <View className="w-full flex-row items-center justify-between rounded-input bg-bg-page px-3 py-1">
          <Text
            className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-primary"
            style={{ fontWeight: '500' }}
          >
            Historical Returns
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
            {returns}
          </Text>
        </View>

        <View className="w-full gap-2 px-1">
          <Text
            className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
            style={{ fontWeight: '700' }}
          >
            <Numerals className="font-mulish-bold">{amountLabel}</Numerals>
          </Text>

          <View className="gap-2 px-2">
            {holdings.map((holding) => (
              <HoldingRow key={holding.label} holding={holding} />
            ))}
          </View>
        </View>

        <View className="w-full flex-row items-center gap-2 px-2">
          <Image
            accessibilityIgnoresInvertColors
            contentFit="cover"
            source={managerAvatarSource}
            style={{ width: 24, height: 24, borderRadius: 12 }}
          />
          <View className="min-w-0 flex-1">
            <Text
              className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-secondary"
              style={{ fontWeight: '700' }}
            >
              {managerName}
            </Text>
            <Text
              className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
              style={{ fontWeight: '600' }}
            >
              <Numerals>{managerBio}</Numerals>
            </Text>
          </View>
        </View>

        <View className="w-full flex-row flex-wrap items-center justify-center gap-y-1 px-1">
          {tags.map((tag) => (
            <Chip
              key={tag}
              accessibilityRole="text"
              className="border-[0.5px] border-brand-secondary bg-bg-page px-2 py-0.5"
              textClassName="font-mulish text-mobile-tertiary-text"
            >
              {tag}
            </Chip>
          ))}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'border-border-default relative w-full overflow-visible rounded-small-card border bg-bg-card',
        isCompact ? 'p-3' : 'gap-4 p-4',
        showPopularTag && 'pt-5',
        className,
      )}
      onPress={onPress}
      {...pressableProps}
    >
      {showPopularTag ? (
        <View
          className="absolute left-0 right-0 top-0 z-10 items-center"
          pointerEvents="none"
        >
          <BestForYouTag height={20} width={120} />
        </View>
      ) : null}

      <View className="flex-row items-center gap-4">
        {leading ?? <FundLogo fundName={title} size="lg" />}
        <View className="min-w-0 flex-1">
          <Text
            className={cn(
              'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading',
              variant === 'featured' && 'underline',
            )}
          >
            {title}
          </Text>
          {subtitle && !isCompact ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {subtitle}
            </Text>
          ) : null}
          {isCompact && subtitle ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View className="items-end">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
            {returns}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {returnsSuffix}
          </Text>
        </View>
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={ChevronRight}
          size={20}
        />
      </View>

      {!isCompact && allocations.length > 0 ? (
        <>
          <View className="bg-border-default h-px" />
          <View className="flex-row gap-2">
            {allocations.map((item) => (
              <View
                key={item.label}
                className={cn(
                  'min-w-0 flex-1 items-center rounded-small-card bg-bg-input-field p-2 opacity-80',
                  item.tintClassName,
                )}
              >
                <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-primary">
                  <Numerals>{item.label}</Numerals>
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {!isCompact && disclaimer ? (
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>{disclaimer}</Numerals>
        </Text>
      ) : null}

      {!isCompact && onExplorePress ? (
        <Pressable
          accessibilityRole="button"
          className="self-center rounded-small-card border border-text-tertiary bg-buttons-secondary px-2 py-1"
          onPress={onExplorePress}
        >
          <View className="flex-row items-center gap-1">
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
              {exploreLabel}
            </Text>
            <NativeWindLucideIcon
              className="text-text-primary"
              icon={ArrowRight}
              size={10}
            />
          </View>
        </Pressable>
      ) : null}
    </Pressable>
  );
}
