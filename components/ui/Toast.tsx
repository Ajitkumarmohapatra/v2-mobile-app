import { cn } from '@/lib/cn';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export type ToastVariant = 'warning' | 'success' | 'error' | 'info';

const containerVariants: Record<ToastVariant, string> = {
  warning: 'border-semantic-warning bg-semantic-warn-bg',
  success: 'border-semantic-success bg-semantic-succ-bg',
  error: 'border-semantic-error bg-semantic-error-bg',
  info: 'border-semantic-info bg-semantic-info-bg',
};

const textVariants: Record<ToastVariant, string> = {
  warning: 'text-semantic-warning',
  success: 'text-semantic-success',
  error: 'text-semantic-error',
  info: 'text-semantic-info',
};

const iconNames: Record<
  ToastVariant,
  keyof typeof Ionicons.glyphMap
> = {
  warning: 'warning',
  success: 'checkmark-circle',
  error: 'close-circle',
  info: 'information-circle',
};

export interface ToastProps {
  variant?: ToastVariant;
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}

/** BM Design `Toasts` — inline feedback banner. */
export function Toast({
  variant = 'warning',
  title,
  description,
  icon,
  className,
}: ToastProps) {
  const colors = useThemeColors();
  const iconColor = colors.semantic[variant];

  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-space-12 rounded-input border px-space-12 py-space-8',
        containerVariants[variant],
        className,
      )}
      accessibilityRole="alert"
    >
      <View className="size-6 items-center justify-center">
        {icon ?? (
          <Ionicons color={iconColor} name={iconNames[variant]} size={20} />
        )}
      </View>
      <View className="min-w-0 flex-1 gap-space-4">
        <Text
          className={cn(
            textStyleClassName(mobileTextStyles.secondary, {
              colorClass: textVariants[variant],
            }),
            'font-mulish-bold',
          )}
        >
          {title}
        </Text>
        {description ? (
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: textVariants[variant],
            })}
          >
            {description}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
