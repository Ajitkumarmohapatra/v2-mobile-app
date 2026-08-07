import { Text } from 'react-native';

import { cn } from '@/lib/utils';

export interface PageHeadingProps {
  leadingText?: string;
  highlightedText: string;
  trailingText?: string;
  className?: string;
  highlightedTextClassName?: string;
}

export function PageHeading({
  leadingText,
  highlightedText,
  trailingText,
  className,
  highlightedTextClassName,
}: PageHeadingProps) {
  return (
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
}
