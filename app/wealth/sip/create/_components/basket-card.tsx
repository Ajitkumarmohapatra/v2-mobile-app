import { CardPressable } from '@/components/ui/card/card';
import { TagPopular } from '@/components/ui/tag/tag-popular';
import {
  AxisTrustLogo,
  IciciTrustLogo,
  SbiTrustLogo,
} from '@/components/ui/trust/trust-bank-logos';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageSource } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

const FUND_MANAGER_AVATAR = require('@/assets/images/wealth/fund-manager-avatar.png');

type HoldingIconKey = 'stocks' | 'fd' | 'gold';

const HOLDING_ICONS: Record<HoldingIconKey, ImageSource> = {
  stocks: require('@/assets/images/wealth/holding-stocks.png'),
  fd: require('@/assets/images/wealth/holding-fd.png'),
  gold: require('@/assets/images/wealth/holding-gold.png'),
};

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
  icon: HoldingIconKey;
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
    icon: 'stocks',
    tintClassName: 'bg-[#e1fcf3]',
    iconRotate: true,
  },
  {
    label: 'FD',
    amount: '₹22',
    icon: 'fd',
    tintClassName: 'bg-[#d3e1f5]',
  },
  {
    label: 'Gold',
    amount: '₹15',
    icon: 'gold',
    tintClassName: 'bg-[#fef5e7]',
  },
];

function PartnerLogos() {
  return (
    <View className="relative h-7 w-[68px]">
      <View className="absolute left-0 top-0 z-[3]">
        <IciciTrustLogo size={28} />
      </View>
      <View className="absolute left-[20px] top-0 z-[2]">
        <SbiTrustLogo size={28} />
      </View>
      <View className="absolute left-[40px] top-0 z-[1]">
        <AxisTrustLogo size={28} />
      </View>
    </View>
  );
}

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
            <Image
              accessibilityIgnoresInvertColors
              contentFit="contain"
              source={HOLDING_ICONS[holding.icon]}
              style={{ width: 18, height: 18 }}
            />
          </View>
        </View>
        <Text
          className={textStyleClassName(mobileTextStyles.button, {
            colorClass: 'text-text-tertiary',
          })}
        >
          {holding.label}
        </Text>
      </View>
      <Text
        className={textStyleClassName(mobileTextStyles.button, {
          colorClass: 'text-text-primary',
        })}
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
  const colors = useThemeColors();
  const isCompact = variant === 'compact' || variant === 'fund';
  const isSip = variant === 'sip';

  if (isSip) {
    return (
      <CardPressable
        className={cn(
          'w-full gap-space-16 overflow-hidden border border-brand-secondary px-space-8 py-space-16',
          className,
        )}
        padding="none"
        onPress={onPress}
        style={{
          shadowColor: '#EDEFEB',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 1,
          shadowRadius: 4,
          elevation: 2,
        }}
        {...pressableProps}
      >
          <View className="w-full flex-row items-center">
            <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
              {leading ?? <PartnerLogos />}
              <View className="min-w-0 flex-1">
                <View className="flex-row items-center gap-1">
                  <Text
                    className={cn(
                      'underline',
                      textStyleClassName(mobileTextStyles.body, {
                        colorClass: 'text-brand-secondary',
                      }),
                    )}
                    style={{ fontWeight: '700' }}
                  >
                    {title}
                  </Text>
                  <Ionicons
                    color={colors.brand.secondary}
                    name="open-outline"
                    size={12}
                  />
                </View>
                <Text
                  className={textStyleClassName(mobileTextStyles.tertiary, {
                    colorClass: 'text-text-heading',
                  })}
                  style={{ fontSize: 10, lineHeight: 15 }}
                >
                  {subtitle}
                </Text>
              </View>
            </View>
          </View>

        <View className="w-full flex-row items-center justify-between rounded-input bg-bg-page px-space-12 py-1">
          <Text
            className={textStyleClassName(mobileTextStyles.button, {
              colorClass: 'text-text-primary',
            })}
            style={{ fontWeight: '500' }}
          >
            Historical Returns
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-highlighted-text',
            })}
          >
            {returns}
          </Text>
        </View>

        <View className="w-full gap-space-8 px-1">
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
            style={{ fontWeight: '700' }}
          >
            {amountLabel}
          </Text>

          <View className="gap-space-8 px-space-8">
            {holdings.map((holding) => (
              <HoldingRow key={holding.label} holding={holding} />
            ))}
          </View>
        </View>

        <View className="w-full flex-row items-center gap-space-8 px-space-8">
          <Image
            accessibilityIgnoresInvertColors
            contentFit="cover"
            source={managerAvatarSource}
            style={{ width: 24, height: 24, borderRadius: 12 }}
          />
          <View className="min-w-0 flex-1">
            <Text
              className={textStyleClassName(mobileTextStyles.button, {
                colorClass: 'text-text-secondary',
              })}
              style={{ fontWeight: '700' }}
            >
              {managerName}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-secondary',
              })}
              style={{ fontWeight: '600' }}
            >
              {managerBio}
            </Text>
          </View>
        </View>

        <View className="w-full flex-row flex-wrap items-center justify-between gap-y-2 px-1">
          {tags.map((tag) => (
            <View
              key={tag}
              className="rounded-pill border-[0.5px] border-brand-secondary bg-bg-page px-space-8 py-0.5"
            >
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-primary',
                })}
              >
                {tag}
              </Text>
            </View>
          ))}
          </View>
      </CardPressable>
    );
  }

  return (
    <CardPressable
      border
      className={cn(
        'border-border-default relative overflow-visible',
        isCompact ? 'p-space-12' : 'gap-space-16 p-space-16',
        showPopularTag && 'pt-space-20',
        className,
      )}
      padding="none"
      onPress={onPress}
      {...pressableProps}
    >
      {showPopularTag ? (
        <View className="absolute right-[16px] top-0 z-10">
          <TagPopular />
        </View>
      ) : null}

      <View className="flex-row items-center gap-space-16">
        {leading ?? <PartnerLogos />}
        <View className="min-w-0 flex-1">
          <Text
            className={cn(
              textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-heading',
              }),
              variant === 'featured' && 'underline',
            )}
          >
            {title}
          </Text>
          {subtitle && !isCompact ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {subtitle}
            </Text>
          ) : null}
          {isCompact && subtitle ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View className="items-end">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-highlighted-text',
            })}
          >
            {returns}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {returnsSuffix}
          </Text>
        </View>
        <Ionicons
          color={colors.text.secondary}
          name="chevron-forward"
          size={20}
        />
      </View>

      {!isCompact && allocations.length > 0 ? (
        <>
          <View className="bg-border-default h-px" />
          <View className="flex-row gap-space-8">
            {allocations.map((item) => (
              <View
                key={item.label}
                className={cn(
                  'min-w-0 flex-1 items-center rounded-small-card bg-bg-input-field p-space-8 opacity-80',
                  item.tintClassName,
                )}
              >
                <Text
                  className={textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-text-primary',
                  })}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {!isCompact && disclaimer ? (
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {disclaimer}
        </Text>
      ) : null}

      {!isCompact && onExplorePress ? (
        <Pressable
          accessibilityRole="button"
          className="self-center rounded-small-card border border-text-tertiary bg-buttons-secondary px-space-8 py-1"
          onPress={onExplorePress}
        >
          <View className="flex-row items-center gap-1">
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-primary',
              })}
            >
              {exploreLabel}
            </Text>
            <Ionicons
              color={colors.text.primary}
              name="arrow-forward"
              size={10}
            />
          </View>
        </Pressable>
      ) : null}
    </CardPressable>
  );
}
