import { Numerals } from '@/components/ui-v2/numerals';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

export interface FundSummaryHeaderProps {
  title: string;
  category: string;
  riskProfile: string;
  returns: string;
  /** Omitted when the fact sheet carries no suffix. */
  returnsSuffix?: string | null;
  /** Resolved AMC logo, or null when the fund house could not be identified. */
  logo?: { uri: string } | null;
}

/**
 * Fund hero card from Figma `4960:22274`.
 *
 * No performance chart: the detail endpoint returns no historical series, and
 * a fixed 1/3/5/10-year graphic would read as this fund's real performance.
 */
export function FundSummaryHeader({
  title,
  category,
  riskProfile,
  returns,
  returnsSuffix,
  logo,
}: FundSummaryHeaderProps) {
  return (
    <View className="gap-space-16 bg-bg-card p-space-16">
      <View className="w-full flex-row items-center">
        <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
          {logo ? (
            <Image
              accessibilityIgnoresInvertColors
              contentFit="contain"
              source={logo}
              style={{ width: 36, height: 36, borderRadius: 18 }}
            />
          ) : null}
          <View className="min-w-0 flex-1 gap-0.5">
            <Text
              className="font-helvetica-bold text-mobile-heading-3 leading-150 text-text-primary"
              numberOfLines={2}
            >
              {title}
            </Text>
            <View className="flex-row items-center gap-space-8">
              <Text className="font-helvetica text-mobile-secondary-text leading-150 text-text-secondary">
                <Numerals>{category}</Numerals>
              </Text>
            </View>
          </View>
        </View>

        <View className="shrink-0 items-end pl-space-8">
          {/*
            The `~15% p.a.` returns headline stays Helvetica — the app's one
            figure that is set as display type rather than as a numeral.
          */}
          <Text className="font-helvetica-bold text-mobile-heading-2 leading-130 text-text-highlighted-text">
            {returns}
          </Text>
          {returnsSuffix ? (
            <Text className="font-helvetica text-mobile-body-text leading-150 text-text-secondary">
              {returnsSuffix}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
