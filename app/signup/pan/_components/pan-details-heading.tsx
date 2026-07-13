import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export type PanDetailsHeadingVariant = 'enter' | 'manual' | 'confirm';

const HEADING_STYLE = {
  fontFamily: fontFamilies.denton.medium,
  fontSize: 32,
  lineHeight: 38.4,
} as const;

/**
 * State-driven heading for the consolidated PAN details screen.
 * - `enter`: fresh signup manual entry (`4960:23046`).
 * - `manual`: auto-fetch failed, enter details manually (`5674:21451`).
 * - `confirm`: fetched details, confirm/fix them (`4960:23046`).
 */
export function PanDetailsHeading({
  variant,
  className,
}: {
  variant: PanDetailsHeadingVariant;
  className?: string;
}) {
  return (
    <View className={cn('gap-space-8', className)}>
      {variant === 'enter' ? (
        <Text style={HEADING_STYLE}>
          <Text className="text-text-primary">Enter your </Text>
          <Text
            className="text-brand-secondary"
            style={{ fontStyle: 'italic' }}
          >
            PAN
          </Text>
        </Text>
      ) : variant === 'manual' ? (
        <Text style={HEADING_STYLE}>
          <Text className="text-text-primary">Enter details </Text>
          <Text className="text-brand-secondary">manually</Text>
        </Text>
      ) : (
        <Text style={HEADING_STYLE}>
          <Text className="text-text-primary">Confirm your </Text>
          <Text className="text-brand-secondary">details</Text>
        </Text>
      )}
    </View>
  );
}
