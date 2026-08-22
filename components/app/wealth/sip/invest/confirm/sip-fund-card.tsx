import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Pressable, Text, View } from 'react-native';

export interface SipFundCardProps {
  /** Opens the fund's detail sheet. Omitted, the card is inert, not tappable. */
  onPress?: () => void;
  /** The fund this order buys. The card is not drawn without one. */
  fundName: string | null;
  /**
   * The fund's own category line, e.g. `Equity • Multi Asset`. Null when the
   * fact sheet publishes none — the line is dropped, never guessed at from the
   * fund's name.
   */
  category?: string | null;
  /** `DAILY • SIP`. Null when the order carries no frequency. */
  cadenceLabel?: string | null;
}

/**
 * What the money actually buys, named directly under the hero: the fund, its
 * category, and how often the instalment repeats.
 *
 * Renders nothing without a fund name — an unnamed fund card on a success
 * screen reads as an investment into something unspecified.
 */
export function SipFundCard({
  onPress,
  fundName,
  category,
  cadenceLabel,
}: SipFundCardProps) {
  if (!fundName) return null;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="w-full flex-row items-center gap-3 rounded-xl bg-bg-card p-4"
    >
      <View className="rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={fundName} size="lg" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {fundName}
        </Text>
        {category ? (
          <Text
            className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            {category}
          </Text>
        ) : null}
      </View>

      {cadenceLabel ? (
        <View className="shrink-0 rounded-pill border border-border-subtle bg-bg-chip px-2.5 py-1">
          <Text className="font-mulish-bold text-mobile-chip-text leading-[120%] text-text-secondary">
            {cadenceLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
