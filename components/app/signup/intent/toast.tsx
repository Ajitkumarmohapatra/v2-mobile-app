import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Info,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';

export type ToastVariant = 'warning' | 'success' | 'error' | 'info';
export type ToastTone = 'banner' | 'inline';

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

const icons: Record<ToastVariant, LucideIcon> = {
  warning: CircleAlert,
  success: CircleCheck,
  error: CircleX,
  info: Info,
};

export interface ToastProps {
  variant?: ToastVariant;
  /** `inline` — Intent info row (10px, no bordered box). */
  tone?: ToastTone;
  title: string;
  description?: string;
  /** Bold segment inside inline title (Figma: “can do both”). */
  highlight?: string;
  icon?: ReactNode;
  className?: string;
}

/** BM Design `Toasts` — banner alert or inline info row. */
export function Toast({
  variant = 'warning',
  tone = 'banner',
  title,
  description,
  highlight,
  icon,
  className,
}: ToastProps) {
  const Icon = icons[variant];

  if (tone === 'inline') {
    return (
      <View
        accessibilityRole="text"
        className={cn('w-full flex-row items-center gap-space-12', className)}
      >
        <View className="size-6 items-center justify-center rounded-md bg-text-primary/10">
          {icon ?? (
            <NativeWindLucideIcon
              className={
                variant === 'info' ? 'text-text-primary' : textVariants[variant]
              }
              icon={Icon}
              size={16}
            />
          )}
        </View>
        <Text
          className={cn(
            'min-w-0 flex-1',
            textStyleClassName(mobileTextStyles.tertiary, {
              colorClass:
                variant === 'info'
                  ? 'text-text-primary'
                  : textVariants[variant],
            }),
          )}
        >
          {highlight ? (
            <>
              {title}
              <Text className="font-helvetica-bold">{highlight}</Text>
            </>
          ) : (
            title
          )}
          {description}
        </Text>
      </View>
    );
  }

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
          <NativeWindLucideIcon
            className={textVariants[variant]}
            icon={Icon}
            size={20}
          />
        )}
      </View>
      <View className="min-w-0 flex-1 gap-space-4">
        <Text
          className={cn(
            textStyleClassName(mobileTextStyles.secondary, {
              colorClass: textVariants[variant],
            }),
            'font-helvetica-bold',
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
