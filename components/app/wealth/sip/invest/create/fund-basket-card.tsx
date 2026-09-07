import type { AllocationItem, FundManager } from '@/api/types/wealth';
import PopularTag from '@/assets/images/popular.svg';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { HoldingIcon } from '@/components/app/wealth/sip/holding-icon';
import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { cn } from '@/lib/utils';
import {
  toAllocationSlices,
  type AllocationSlice,
  type HoldingBucket,
} from '@/lib/wealth/fund-allocation';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { Image, type ImageSource } from 'expo-image';
import {
  CalendarCheck,
  ExternalLink,
  Lock,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

const MANAGER_AVATAR: ImageSource = remoteImageSource(
  RemoteImage.FundManagerAvatar,
);

const SIP_FUND_TAGS = [
  'Withdraw anytime',
  'No lock-in',
  'No SIP missed penalty',
  'Professionally managed',
];

/** Keys must match `SIP_FUND_TAGS` exactly; an unmatched tag renders with no icon. */
const TAG_ICONS: Record<string, LucideIcon> = {
  'Withdraw anytime': Zap,
  'No lock-in': Lock,
  'No SIP missed penalty': CalendarCheck,
  'Professionally managed': Users,
};

/** Named buckets; everything else falls into `Other` so the parts sum to the amount. */
const BASKET_BUCKETS: HoldingBucket[] = ['stocks', 'fd', 'gold'];

/** Kept separate from `BUCKET_COLORS`, which the fund-details donut still draws with. */
const BASKET_COLORS: Record<HoldingBucket, string> = {
  stocks: '#12B76A',
  fd: '#2E90FA',
  gold: '#E9A13B',
  money: '#7A5AF8',
};

interface BasketPart {
  key: string;
  label: string;
  bucket: HoldingBucket;
  value: number;
  color: string;
}

/** Named buckets are floored, so the remainder is always positive and lands in `Other`. */
function toBasketParts(
  slices: AllocationSlice[],
  amount: number,
): BasketPart[] {
  const whole = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const total = slices.reduce((sum, slice) => sum + slice.percent, 0);

  const named = BASKET_BUCKETS.map((bucket) => {
    const own = slices.filter((slice) => slice.bucket === bucket);
    const percent = own.reduce((sum, slice) => sum + slice.percent, 0);
    return {
      key: bucket,
      label: own[0]?.label ?? bucket.toUpperCase(),
      bucket,
      value: total > 0 ? Math.floor((whole * percent) / total) : 0,
      color: BASKET_COLORS[bucket],
    };
  });

  const spent = named.reduce((sum, part) => sum + part.value, 0);

  return [
    ...named,
    {
      key: 'other',
      label: 'Other',
      bucket: 'money',
      value: Math.max(0, whole - spent),
      color: BASKET_COLORS.money,
    },
  ];
}

export interface FundBasketCardProps {
  fundName: string;
  alias: string;
  subtitle?: string;
  returnsLabel: string;
  allocation: AllocationItem[] | null | undefined;
  amount: number | null;
  amountLabel?: string;
  tags?: string[];
  manager?: FundManager | null;
  recommended?: boolean;
  onPress?: () => void;
  className?: string;
}

function AllocationBar({ parts }: { parts: BasketPart[] }) {
  const drawn = parts.filter((part) => part.value > 0);
  if (!drawn.length) return null;

  return (
    <View className="h-2 w-full flex-row overflow-hidden rounded-pill">
      {drawn.map((part) => (
        <View
          key={part.key}
          style={{ flexGrow: part.value, backgroundColor: part.color }}
        />
      ))}
    </View>
  );
}

function HoldingTile({ part }: { part: BasketPart }) {
  const slice: AllocationSlice = {
    key: part.key,
    label: part.label,
    percent: 0,
    color: part.color,
    bucket: part.bucket,
  };

  return (
    <View
      className="w-[48%] flex-row items-center justify-between gap-2 rounded-input border px-3 py-2"
      style={{
        backgroundColor: `${part.color}14`,
        borderColor: `${part.color}33`,
      }}
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-2">
        <HoldingIcon size={18} slice={slice} />
        <Text
          className="min-w-0 shrink font-mulish text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {part.label}
        </Text>
      </View>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        {formatSipAmount(part.value)}
      </Text>
    </View>
  );
}

export function FundBasketCard({
  fundName,
  alias,
  subtitle = 'A SEBI Regulated Fund',
  returnsLabel,
  allocation,
  amount,
  amountLabel,
  tags = SIP_FUND_TAGS,
  manager,
  recommended = false,
  onPress,
  className,
}: FundBasketCardProps) {
  const slices = toAllocationSlices(allocation);
  const parts = amount == null ? [] : toBasketParts(slices, amount);

  return (
    <View className={cn('w-full', recommended && 'pt-2', className)}>
      {recommended ? (
        <View
          className="absolute left-0 right-0 top-0.5 z-10 items-center"
          pointerEvents="none"
        >
          <PopularTag height={20} width={75} />
        </View>
      ) : null}

      <Pressable
        accessibilityHint="Opens this fund's details"
        accessibilityRole="button"
        className="w-full gap-4  rounded-xl border border-brand-secondary bg-bg-card p-4"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="w-full flex-row items-center gap-2">
          <View className="rounded-full border border-text-highlighted-text p-1">
            <FundLogo fundName={fundName} size="lg" />
          </View>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center justify-between gap-3">
              <Text
                className={cn(
                  'min-w-0 shrink font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text underline',
                )}
              >
                {alias}
              </Text>
              <NativeWindLucideIcon
                className="text-text-highlighted-text"
                icon={ExternalLink}
                size={20}
              />
            </View>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {subtitle}
            </Text>
          </View>
        </View>

        <View className="w-full flex-row items-center justify-between rounded-input bg-bg-page px-3 py-4">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Historical Returns
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
            {returnsLabel}
          </Text>
        </View>
        {amount != null && slices.length ? (
          <View className="w-full gap-3">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              <Numerals className="font-mulish-bold">
                {amountLabel ?? `Where your ${formatSipAmount(amount)} goes`}
              </Numerals>
            </Text>
            <AllocationBar parts={parts} />
            <View className="w-full flex-row flex-wrap justify-between gap-y-2">
              {parts.map((part) => (
                <HoldingTile key={part.key} part={part} />
              ))}
            </View>
          </View>
        ) : null}

        {manager?.name ? (
          <View className="w-full flex-row items-center gap-2 border-t border-border-subtle pt-4">
            <Image
              accessibilityIgnoresInvertColors
              contentFit="cover"
              source={MANAGER_AVATAR}
              style={{ width: 32, height: 32, borderRadius: 16 }}
            />
            <View className="min-w-0 flex-1">
              <Text
                className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-secondary"
                numberOfLines={1}
              >
                Managed by {manager.name}
              </Text>
              {manager.bio ? (
                <Text
                  className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
                  numberOfLines={2}
                >
                  {manager.bio}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <View className="w-full flex-row flex-wrap items-center justify-between gap-y-2">
          {tags.map((tag) => {
            const icon = TAG_ICONS[tag];
            return (
              <Chip
                key={tag}
                accessibilityRole="text"
                className="w-[48%] justify-start border-[0.5px] border-brand-secondary bg-bg-page px-2 py-1"
                icon={
                  icon ? (
                    <NativeWindLucideIcon
                      className="text-brand-secondary"
                      icon={icon}
                      size={12}
                    />
                  ) : undefined
                }
                textClassName="font-mulish"
              >
                {tag}
              </Chip>
            );
          })}
        </View>
      </Pressable>
    </View>
  );
}
