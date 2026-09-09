import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface PageHeadingProps {
  leadingText?: string;
  highlightedText: string;
  trailingText?: string;
  className?: string;
  highlightedTextClassName?: string;
  icon?: ReactNode;
}

export function PageHeading({
  leadingText,
  highlightedText,
  trailingText,
  className,
  highlightedTextClassName,
  icon,
}: PageHeadingProps) {
  const heading = (
    <Text
      className={cn(
        'gap-1 font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary',
        className,
      )}
    >
      {leadingText ? (
        <Text className="font-mulish-bold text-text-primary">
          {leadingText}{' '}
        </Text>
      ) : null}
      <Text
        className={cn(
          'font-mulish-bold text-text-highlighted-text',
          highlightedTextClassName,
        )}
      >
        {highlightedText}{' '}
      </Text>
      {trailingText ? (
        <Text className="font-mulish-bold text-text-primary">
          {trailingText}
        </Text>
      ) : null}
    </Text>
  );

  if (!icon) return heading;

  return (
    <View className="w-full flex-row items-start gap-3">
      <View className="pt-1">{icon}</View>
      <View className="min-w-0 flex-1">{heading}</View>
    </View>
  );
}
