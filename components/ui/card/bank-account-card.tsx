import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

import { RadioButton } from '@/components/ui/input/radio-button';

export interface BankAccountCardProps extends Omit<PressableProps, 'children'> {
  accountHolderName: string;
  bankLabel: string;
  selected?: boolean;
  logo?: ReactNode;
  className?: string;
}

/** BM Design `Bank accounts card` — selectable linked account row. */
export function BankAccountCard({
  accountHolderName,
  bankLabel,
  selected = false,
  logo,
  className,
  accessibilityRole = 'radio',
  ...pressableProps
}: BankAccountCardProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'w-full flex-row items-center gap-space-8 rounded-small-card bg-bg-card p-space-16',
        className,
      )}
      {...pressableProps}
    >
      <View className="border-border-default size-9 items-center justify-center overflow-hidden rounded-[18px] border bg-neutrals-white">
        {logo ?? (
          <View className="size-[22px] rounded-full bg-semantic-info-bg" />
        )}
      </View>

      <View className="min-w-0 flex-1 gap-0">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-heading',
          })}
        >
          {accountHolderName}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          {bankLabel}
        </Text>
      </View>

      <RadioButton accent="save" selected={selected} />
    </Pressable>
  );
}
