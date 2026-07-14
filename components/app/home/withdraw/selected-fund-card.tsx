import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import type { WithdrawFolio } from '@/app/home/withdraw/_shared/withdraw-data';
import { formatRupees } from '@/lib/utils';

/** Selected fund card with deduction pill (`5723:21226`). */
export function SelectedFundCard({
  folio,
  deduction,
}: {
  folio: WithdrawFolio;
  deduction: number;
}) {
  return (
    <View className="w-full rounded-small-card border border-brand-accent bg-bg-card p-space-16">
      <View className="w-full gap-0.5">
        <View className="w-full flex-row items-center justify-between gap-space-8">
          <Text
            className={cn(
              'min-w-0 flex-1 font-mulish-bold',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              }),
            )}
            numberOfLines={1}
          >
            Folio - {folio.folioNumber}
          </Text>
          <Text
            className={cn(
              'font-mulish-bold',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              }),
            )}
          >
            {folio.amount}
          </Text>
        </View>

        <View className="w-full flex-row items-center justify-between gap-space-8">
          <View className="rounded-[20px] bg-bg-elevated px-space-8 py-0.5">
            <Text className="font-mulish text-[10px] text-text-primary">
              {folio.fundName}
            </Text>
          </View>
          <View className="rounded-[20px] bg-semantic-error-bg px-space-8 py-0.5">
            <Text className="font-mulish text-[10px] text-semantic-error">
              - {formatRupees(deduction)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
