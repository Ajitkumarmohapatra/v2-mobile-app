import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Text, View } from 'react-native';

export interface TransactionFundCardProps {
  /** Backend `fundName`. Null when core-server could not resolve the scheme. */
  fundName: string | null;
  /** Backend `amcs` — asset-class / fund-house tags, joined for display. */
  tags: string[];
  /** `DAILY • SIP`, `LUMPSUM`, `REDEMPTION`. Null when neither field is set. */
  kindLabel: string | null;
}

/**
 * The fund this transaction moved money into or out of.
 *
 * Rendered only when core-server named a fund: an unresolved scheme leaves the
 * card out entirely rather than drawing an anonymous mark and an empty title.
 */
export function TransactionFundCard({
  fundName,
  tags,
  kindLabel,
}: TransactionFundCardProps) {
  if (!fundName) return null;

  return (
    <View className="w-full flex-row items-center gap-3 rounded-small-card bg-bg-card p-3">
      <View className="rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={fundName} size="lg" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {fundName}
        </Text>
        {tags.length ? (
          <Text
            className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            {tags.join(' • ')}
          </Text>
        ) : null}
      </View>

      {kindLabel ? (
        <View className="shrink-0 rounded-pill border border-border-strong bg-brand-accent/10 px-2 py-1">
          <Text className="font-mulish-bold text-mobile-tertiary-text leading-[150%] text-text-primary">
            {kindLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
