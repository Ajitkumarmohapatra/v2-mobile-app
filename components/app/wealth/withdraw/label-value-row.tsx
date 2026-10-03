import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export function LabelValueRow({
  label,
  value,
  className,
  labelClassName,
  valueClassName,
  valueNumberOfLines,
}: {
  label: ReactNode;
  value?: ReactNode;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
  valueNumberOfLines?: number;
}) {
  const hasValue = value !== null && value !== undefined;
  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between gap-3',
        className,
      )}
    >
      <Text
        className={cn(
          'min-w-0 flex-1 font-mulish text-mobile-body-text text-text-secondary',
          labelClassName,
        )}
      >
        {label}
      </Text>
      {hasValue ? (
        <Text
          className={cn(
            'font-mulish-bold text-mobile-body-text text-text-primary',
            valueClassName,
          )}
          numberOfLines={valueNumberOfLines}
        >
          {value}
        </Text>
      ) : null}
    </View>
  );
}
