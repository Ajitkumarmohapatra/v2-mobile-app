import { Text } from 'react-native';

import { cn } from '@/lib/utils';

export interface PageHeadingProps {
  leadingText?: string;
  highlightedText: string;
  trailingText?: string;
  className?: string;
}

export function PageHeading({
  leadingText,
  highlightedText,
  trailingText,
  className,
}: PageHeadingProps) {
  return (
    <Text
      className={cn(
        'font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary',
        className,
      )}
    >
      {leadingText ? (
        <Text className="text-text-primary">{leadingText}</Text>
      ) : null}
      <Text className="text-brand-secondary">{highlightedText}</Text>
      {trailingText ? (
        <Text className="text-text-primary">{trailingText}</Text>
      ) : null}
    </Text>
  );
}
