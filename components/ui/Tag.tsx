import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface TagProps {
  children: string;
  icon?: ReactNode;
  className?: string;
}

/** BM Design `Tags` — pill chip with optional icon slot. */
export function Tag({ children, icon, className }: TagProps) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-0.5 rounded-pill border border-brand-accent bg-brand-stepper px-space-4 py-0.5',
        className,
      )}
    >
      {icon ? <View className="size-4 items-center justify-center">{icon}</View> : null}
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-primary',
        })}
      >
        {children}
      </Text>
    </View>
  );
}
