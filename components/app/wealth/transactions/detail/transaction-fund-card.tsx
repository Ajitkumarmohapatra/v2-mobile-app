import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface TransactionFundCardProps {
  /** Backend `fundName`. Null when core-server could not resolve the scheme. */
  fundName: string | null;
  alias?: string | null;
  /** Backend `amcs` — asset-class / fund-house tags, joined for display. */
  tags: string[];
  /** `DAILY • SIP`, `LUMPSUM`, `REDEMPTION`. Null when neither field is set. */
  kindLabel: string | null;
  /**
   * Opens the investment order this transaction was placed against. Omitted
   * when the transaction names no order — a redemption, or a payload from
   * before core-server published `investmentOrderId` — and the card is then
   * inert rather than a button that leads nowhere.
   */
  onPress?: () => void;
}

/**
 * The fund this transaction moved money into or out of.
 *
 * Rendered only when core-server named a fund: an unresolved scheme leaves the
 * card out entirely rather than drawing an anonymous mark and an empty title.
 */
export function TransactionFundCard({
  fundName,
  alias,
  tags,
  kindLabel,
  onPress,
}: TransactionFundCardProps) {
  if (!fundName) return null;

  const title = alias || fundName;
  const subtitle = tags.length ? tags.join(' • ') : null;

  return (
    <Pressable
      accessibilityHint={
        onPress ? 'Opens this investment’s details' : undefined
      }
      accessibilityLabel={[title, subtitle, kindLabel]
        .filter(Boolean)
        .join(', ')}
      accessibilityRole={onPress ? 'button' : 'text'}
      className="w-full flex-row items-center gap-3 rounded-small-card bg-bg-card p-3 active:opacity-80"
      disabled={!onPress}
      onPress={onPress}
    >
      <View className="rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={fundName} size="lg" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View className="shrink-0 flex-row items-center gap-1">
        {kindLabel ? (
          <View className="rounded-pill border border-border-strong bg-brand-accent/10 px-2 py-1">
            <Text className="font-mulish-bold text-mobile-tertiary-text leading-[150%] text-text-primary">
              {kindLabel}
            </Text>
          </View>
        ) : null}

        {onPress ? (
          <NativeWindLucideIcon
            className="text-text-tertiary"
            icon={ChevronRight}
            size={18}
            strokeWidth={2}
          />
        ) : null}
      </View>
    </Pressable>
  );
}
