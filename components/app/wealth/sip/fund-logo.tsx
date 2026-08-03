import { Text, View } from 'react-native';

import { Image } from '@/components/ui-v2/nativewind-image';
import { resolveAmcLogoSource } from '@/lib/assets';
import { cn } from '@/lib/utils';

/**
 * The sizes a fund mark is drawn at.
 *
 * A closed set rather than a free number: Tailwind only emits the classes it
 * can see in the source, so a size computed at runtime would compile to a class
 * that does not exist. Every call site already asked for one of these.
 */
export type FundLogoSize = 'sm' | 'md' | 'lg' | 'xl';

const BOX_CLASS: Record<FundLogoSize, string> = {
  sm: 'h-4 w-4 rounded-full',
  md: 'h-5 w-5 rounded-full',
  lg: 'h-7 w-7 rounded-full',
  xl: 'h-9 w-9 rounded-full',
};

/** Initial is drawn at half the box, with the box height as its line box. */
const INITIAL_CLASS: Record<FundLogoSize, string> = {
  sm: 'text-mobile-chip-text leading-[120%]',
  md: 'text-mobile-tertiary-text leading-[150%]',
  lg: 'text-mobile-body-text leading-[150%]',
  xl: 'text-mobile-heading-3 leading-[150%]',
};

/**
 * Single AMC mark for one fund, resolved from the fund name the backend sends.
 *
 * A fund belongs to exactly one fund house, so it gets exactly one logo. When
 * the name matches no known house, a neutral initial stands in — never another
 * house's mark, and never a stack of unrelated ones.
 */
export function FundLogo({
  fundName,
  size = 'sm',
}: {
  fundName?: string | null;
  size?: FundLogoSize;
}) {
  const source = resolveAmcLogoSource(fundName);

  if (source) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        className={BOX_CLASS[size]}
        contentFit="contain"
        source={source}
      />
    );
  }

  const initial = fundName?.trim().charAt(0).toUpperCase();

  return (
    <View
      className={cn('items-center justify-center bg-bg-chip', BOX_CLASS[size])}
    >
      {initial ? (
        <Text
          className={cn(
            'font-mulish-bold text-text-secondary',
            INITIAL_CLASS[size],
          )}
        >
          {initial}
        </Text>
      ) : null}
    </View>
  );
}
