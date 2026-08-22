import { Numerals } from '@/components/ui-v2/numerals';
import { loanAgainstFundsAmount } from '@/lib/borrow';
import { useThemeColors } from '@/lib/theme';
import { cn, formatRupees } from '@/lib/utils';
import {
  WITHDRAW_COMPARISON_ROWS,
  type ComparisonCell,
  type ComparisonRow,
} from '@/lib/wealth/withdraw-comparison';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

const TONE_CLASS: Record<NonNullable<ComparisonCell['tone']>, string> = {
  primary: 'text-text-primary',
  secondary: 'text-text-secondary',
  error: 'text-semantic-error',
  brand: 'text-brand-secondary',
};

function ComparisonValue({ cell }: { cell: ComparisonCell }) {
  const tone = cell.tone ?? 'primary';
  const extrabold = cell.emphasis === 'extrabold';
  const fontClass = extrabold ? 'font-mulish-extrabold' : 'font-mulish-medium';
  const monoClass = extrabold ? 'font-mulish-extrabold' : 'font-mulish-medium';

  return (
    <View className="w-28 items-end">
      {cell.lines.map((line, index) => (
        <Text
          key={`${line}-${index}`}
          className={cn(
            fontClass,
            'text-right text-mobile-secondary-text leading-[150%]',
            TONE_CLASS[tone],
          )}
        >
          <Numerals className={monoClass}>{line}</Numerals>
        </Text>
      ))}
    </View>
  );
}

export interface BorrowComparisonTableProps {
  /** Sum of `maxRedemptionAmount` — what a redemption would pay out today. */
  redeemableAmount: number;
}

/**
 * The one row that is not a fixed claim about the two products.
 *
 * Both sides are derived from the same holdings, so quoting one of them from a
 * live balance and the other from a constant would put two numbers with no
 * relationship to each other side by side — the comparison only means anything
 * when the borrow figure is this user's own money.
 */
function buildReceiveRow(redeemableAmount: number): ComparisonRow {
  return {
    id: 'receive',
    feature: 'You receive',
    featureTone: 'primary',
    withdraw: {
      lines: [formatRupees(Math.max(0, Math.floor(redeemableAmount)))],
      tone: 'secondary',
      emphasis: 'semibold',
    },
    borrow: {
      lines: [
        'up to ',
        `${formatRupees(loanAgainstFundsAmount(redeemableAmount))}*`,
      ],
      tone: 'brand',
      emphasis: 'extrabold',
    },
  };
}

/** Withdraw vs borrow comparison (`4960:27297`). */
export function BorrowComparisonTable({
  redeemableAmount,
}: BorrowComparisonTableProps) {
  // Follow the theme: a fixed grey shadow glows on the dark canvas.
  const shadowColour = useThemeColors().border.strong;
  const rows = useMemo(
    () => [buildReceiveRow(redeemableAmount), ...WITHDRAW_COMPARISON_ROWS],
    [redeemableAmount],
  );
  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Borrow gives you an upper-edge
      </Text>

      <View
        className="w-full overflow-hidden  rounded-xl border border-brand-secondary bg-bg-card"
        style={{
          shadowColor: shadowColour,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.5,
          shadowRadius: 8,
          elevation: 4,
        }}
      >
        <View className="w-full flex-row items-center border-b-[0.5px] border-text-tertiary bg-bg-chip p-4">
          <Text className="flex-1 font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-primary">
            Feature
          </Text>
          <Text className="w-28 text-right font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-primary">
            Withdraw
          </Text>
          <Text className="w-28 text-right font-mulish-extrabold text-mobile-tertiary-text uppercase leading-[150%] text-brand-secondary">
            Borrow
          </Text>
        </View>

        <View className="w-full gap-0.5 px-4 pb-4">
          {rows.map((row, index) => (
            <View key={row.id}>
              <View className="w-full flex-row items-center px-2 py-[14px]">
                <Text
                  className={cn(
                    'flex-1 font-mulish-medium text-mobile-secondary-text leading-[150%]',
                    row.featureTone === 'primary'
                      ? 'text-text-primary'
                      : 'text-text-secondary',
                  )}
                >
                  {row.feature}
                </Text>
                <ComparisonValue cell={row.withdraw} />
                <ComparisonValue cell={row.borrow} />
              </View>
              {index < rows.length - 1 ? (
                <View className="h-px w-full bg-border-subtle" />
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
