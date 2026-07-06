import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export type IconButtonVariant = 'back' | 'help';

const containerClasses: Record<IconButtonVariant, string> = {
  back: 'h-10 min-w-[71px] flex-row items-center justify-center gap-space-4 rounded-pill bg-bg-icon-bg px-space-12',
  help: 'h-10 min-w-[71px] flex-row items-center justify-center gap-space-8 rounded-pill border border-brand-tint-border bg-buttons-secondary p-space-8',
};

const iconNames: Record<IconButtonVariant, keyof typeof Ionicons.glyphMap> = {
  back: 'chevron-back',
  help: 'chatbubble-ellipses-outline',
};

const labels: Record<IconButtonVariant, string> = {
  back: 'Back',
  help: 'Help',
};

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  variant: IconButtonVariant;
  label?: string;
  icon?: ReactNode;
  className?: string;
}

/** BM Design `Icons Buttons` — Back / Help nav pills. */
export function IconButton({
  variant,
  label,
  icon,
  className,
  accessibilityRole = 'button',
  ...pressableProps
}: IconButtonProps) {
  const colors = useThemeColors();
  const text = label ?? labels[variant];

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole={accessibilityRole}
      className={cn(containerClasses[variant], className)}
      {...pressableProps}
    >
      {icon ?? (
        <Ionicons
          color={colors.text.primary}
          name={iconNames[variant]}
          size={16}
        />
      )}
      <Text
        className={textStyleClassName(mobileTextStyles.button, {
          colorClass: 'text-text-primary',
        })}
      >
        {text}
      </Text>
    </Pressable>
  );
}

/** Invisible spacer matching Back pill width — keeps nav layouts aligned. */
export function IconButtonSpacer({ className }: { className?: string }) {
  return <View className={cn('h-10 min-w-[71px] opacity-0', className)} />;
}
