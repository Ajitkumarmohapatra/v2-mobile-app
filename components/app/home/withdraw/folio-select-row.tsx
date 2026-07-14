import TrendArrow from '@/assets/images/home/trend-arrow.svg';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

import type { WithdrawFolio } from '@/app/home/withdraw/_shared/withdraw-data';

export function FolioSelectRow({
  folio,
  selected,
  onToggle,
}: {
  folio: WithdrawFolio;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <View className="w-full flex-row items-center gap-space-8">
      <CheckboxInput
        boxClassName={cn(
          !selected && 'border-border-accent bg-neutrals-white',
        )}
        checked={selected}
        className="w-auto shrink-0"
        size="sm"
        onCheckedChange={() => onToggle()}
      />

      <Pressable
        accessibilityRole="button"
        className={cn(
          'min-w-0 flex-1 rounded-small-card border bg-bg-card p-space-16',
          selected ? 'border-brand-accent' : 'border-brand-accent',
        )}
        onPress={onToggle}
      >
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
            <View className="flex-row items-center gap-1 rounded-[20px] bg-bg-page px-1 py-0.5">
              <TrendArrow height={4} width={8} />
              <Text className="font-mulish text-[10px] text-brand-decorative">
                {folio.returns}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
