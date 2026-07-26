import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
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
    <View className="-mx-space-16 gap-space-16 bg-bg-card p-space-16">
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
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
              numberOfLines={2}
            >
              {title}
            </Text>
            <View className="flex-row items-center gap-space-8">
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {category}
              </Text>
              <View className="h-3 w-px bg-border-strong" />
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {riskProfile}
              </Text>
            </View>
          </View>
        </View>

        <View className="shrink-0 items-end pl-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-highlighted-text',
            })}
            style={returnsSuffix ? { marginBottom: -4 } : undefined}
          >
            {returns}
          </Text>
          {returnsSuffix ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {returnsSuffix}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
