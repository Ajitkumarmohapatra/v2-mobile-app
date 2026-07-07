import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export interface BankCardProps extends Omit<PressableProps, 'children'> {
  eyebrow?: string;
  title: string;
  hint?: string;
  logo?: ReactNode;
  className?: string;
}

/** BM Design `Bank card` — auto-pay bank selector row. */
export function BankCard({
  eyebrow = 'Auto-pay via',
  title,
  hint,
  logo,
  className,
  accessibilityRole = 'button',
  ...pressableProps
}: BankCardProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      className={cn(
        'w-full flex-row items-center gap-space-16 rounded-large-card py-space-16',
        className,
      )}
      {...pressableProps}
    >
      <View className="border-border-default size-9 items-center justify-center overflow-hidden rounded-[18px] border bg-neutrals-white">
        {logo ?? (
          <View className="size-[22px] rounded-full bg-semantic-info-bg" />
        )}
      </View>

      <View className="min-w-0 flex-1 gap-1">
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {eyebrow}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          })}
        >
          {title}
        </Text>
        {hint ? (
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-highlighted-text',
            })}
          >
            {hint}
          </Text>
        ) : null}
      </View>

      <Ionicons
        color={colors.text.secondary}
        name="chevron-forward"
        size={18}
      />
    </Pressable>
  );
}
