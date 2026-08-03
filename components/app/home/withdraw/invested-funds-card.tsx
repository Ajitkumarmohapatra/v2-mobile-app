import { Text, View } from 'react-native';

import { cn, formatRupees } from '@/lib/utils';

export interface InvestedFundRow {
  /** Stable key — ISIN when the holding has one, else the fund id. */
  key: string;
  name: string;
  /**
   * Redeemable amount for this fund, from `GET /wealth/redemption/info`.
   *
   * Zero is a real answer, not missing data: a holding that is still settling
   * or locked has nothing redeemable yet, and hiding it would leave the user
   * wondering where the fund went.
   */
  redeemableAmount: number;
}

export interface InvestedFundsCardProps {
  funds: InvestedFundRow[];
  className?: string;
}

/** Every fund the user holds, with what each one can currently release. */
export function InvestedFundsCard({
  funds,
  className,
}: InvestedFundsCardProps) {
  if (!funds.length) return null;

  return (
    <View
      className={cn(
        'w-full overflow-hidden rounded-small-card bg-bg-card p-space-24',
        className,
      )}
    >
      <Text className="font-mulish-heavy text-mobile-tertiary-text uppercase leading-[150%] tracking-[2.5px] text-text-secondary">
        Across <Text className="font-mulish-bold">{funds.length}</Text>{' '}
        {funds.length === 1 ? 'fund' : 'funds'}
      </Text>

      <View className="mt-space-16 w-full">
        {funds.map((fund, index) => (
          <View key={fund.key} className="w-full">
            {index > 0 ? (
              <View className="my-space-16 h-px w-full bg-border-subtle" />
            ) : null}
            <View className="w-full flex-row items-start justify-between gap-4">
              <Text
                className={cn(
                  'font-mulish min-w-0 flex-1 text-mobile-heading-3 leading-[150%]',
                  fund.redeemableAmount > 0
                    ? 'text-text-primary'
                    : 'text-text-secondary',
                )}
              >
                {fund.name}
              </Text>
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-heading-3 leading-[150%]',
                  fund.redeemableAmount > 0
                    ? 'text-text-primary'
                    : 'text-text-secondary',
                )}
              >
                {formatRupees(fund.redeemableAmount)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
