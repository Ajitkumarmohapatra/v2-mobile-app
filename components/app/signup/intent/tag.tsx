import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View, type ViewStyle } from 'react-native';

export interface TagProps {
  children: string;
  icon?: ReactNode;
  className?: string;
  style?: ViewStyle;
}

/** BM Design `Tags` — pill chip with optional icon slot. */
export function Tag({ children, icon, className, style }: TagProps) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-space-4 rounded-pill border-[0.5px] border-brand-accent bg-brand-tint-light px-space-8 py-space-4',
        className,
      )}
      style={style}
    >
      {icon ? (
        <View className="size-4 items-center justify-center">{icon}</View>
      ) : null}
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-primary">
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}
