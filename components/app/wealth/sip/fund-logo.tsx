import { Image } from '@/components/ui-v2/nativewind-image';
import { resolveAmcLogoSource } from '@/lib/assets';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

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
