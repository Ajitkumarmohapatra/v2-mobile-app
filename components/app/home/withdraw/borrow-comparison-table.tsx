import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import {
  WITHDRAW_COMPARISON_ROWS,
  type ComparisonCell,
} from '@/lib/mock/withdraw-data';

const TONE_CLASS: Record<NonNullable<ComparisonCell['tone']>, string> = {
  primary: 'text-text-primary',
  secondary: 'text-text-secondary',
  error: 'text-semantic-error',
  brand: 'text-brand-secondary',
};

function ComparisonValue({ cell }: { cell: ComparisonCell }) {
  const tone = cell.tone ?? 'primary';
  const extrabold = cell.emphasis === 'extrabold';
  const fontClass = extrabold
    ? 'font-helvetica-heavy'
    : 'font-helvetica-medium';
  const monoClass = extrabold ? 'font-mono-extrabold' : 'font-mono-medium';

  return (
    <View className="w-[110px] items-end">
      {cell.lines.map((line, index) => (
        <Text
          key={`${line}-${index}`}
          className={cn(
            fontClass,
            'text-right text-mobile-secondary-text leading-150',
            TONE_CLASS[tone],
          )}
        >
          <Numerals className={monoClass}>{line}</Numerals>
        </Text>
      ))}
    </View>
  );
}

/** Withdraw vs borrow comparison (`4960:27297`). */
export function BorrowComparisonTable() {
  // Follow the theme: a fixed grey shadow glows on the dark canvas.
  const shadowColour = useThemeColors().border.strong;
  return (
    <View className="w-full gap-space-8">
      <Text className="font-helvetica-bold text-mobile-heading-3 leading-150 text-text-primary">
        Borrow gives you an upper-edge
      </Text>

      <View
        className="w-full overflow-hidden rounded-small-card border border-brand-secondary bg-bg-card"
        style={{
          shadowColor: shadowColour,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.5,
          shadowRadius: 8,
          elevation: 4,
        }}
      >
        <View className="w-full flex-row items-center border-b-[0.5px] border-text-tertiary bg-bg-chip p-space-16">
          <Text className="flex-1 font-helvetica-bold text-mobile-tertiary-text uppercase leading-150 text-text-primary">
            Feature
          </Text>
          <Text className="w-[110px] text-right font-helvetica-bold text-mobile-tertiary-text uppercase leading-150 text-text-primary">
            Withdraw
          </Text>
          <Text className="w-[110px] text-right font-helvetica-heavy text-mobile-tertiary-text uppercase leading-150 text-brand-secondary">
            Borrow
          </Text>
        </View>

        <View className="w-full gap-0.5 px-space-16 pb-space-16">
          {WITHDRAW_COMPARISON_ROWS.map((row, index) => (
            <View key={row.id}>
              <View className="w-full flex-row items-center px-space-8 py-[14px]">
                <Text
                  className={cn(
                    'flex-1 font-helvetica-medium text-mobile-secondary-text leading-150',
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
              {index < WITHDRAW_COMPARISON_ROWS.length - 1 ? (
                <View className="h-px w-full bg-border-subtle" />
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
