import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { resolveAmcLogoSource } from '@/lib/assets';

/**
 * Single AMC mark for one fund, resolved from the fund name the backend sends.
 *
 * A fund belongs to exactly one fund house, so it gets exactly one logo. When
 * the name matches no known house, a neutral initial stands in — never another
 * house's mark, and never a stack of unrelated ones.
 */
export function FundLogo({
  fundName,
  size = 16,
}: {
  fundName?: string | null;
  size?: number;
}) {
  const source = resolveAmcLogoSource(fundName);
  const dimensions = { width: size, height: size, borderRadius: size / 2 };

  if (source) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={source}
        style={dimensions}
      />
    );
  }

  const initial = fundName?.trim().charAt(0).toUpperCase();

  return (
    <View className="items-center justify-center bg-bg-chip" style={dimensions}>
      {initial ? (
        <Text
          className="font-helvetica-bold text-text-secondary"
          style={{ fontSize: Math.max(8, size * 0.5), lineHeight: size }}
        >
          {initial}
        </Text>
      ) : null}
    </View>
  );
}
