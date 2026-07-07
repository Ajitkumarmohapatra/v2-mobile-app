import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export interface ProfileListRowProps extends Omit<PressableProps, 'children'> {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  showChevron?: boolean;
  destructive?: boolean;
  className?: string;
}

/** BM Design profile/settings list row. */
export function ProfileListRow({
  title,
  subtitle,
  leading,
  showChevron = true,
  destructive = false,
  className,
  accessibilityRole = 'button',
  ...pressableProps
}: ProfileListRowProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      className={cn(
        'border-border-default w-full flex-row items-center gap-space-12 border-b py-space-16',
        className,
      )}
      {...pressableProps}
    >
      {leading ? (
        <View className="size-10 items-center justify-center rounded-small-card bg-bg-icon-bg">
          {leading}
        </View>
      ) : null}

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: destructive
              ? 'text-semantic-error'
              : 'text-text-primary',
          })}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {showChevron ? (
        <Ionicons
          color={colors.text.secondary}
          name="chevron-forward"
          size={18}
        />
      ) : null}
    </Pressable>
  );
}
