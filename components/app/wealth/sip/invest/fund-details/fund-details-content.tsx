import type { FundFact } from '@/api/types/wealth';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export interface FundDetailsContentProps {
  /** Arbitrary label/value rows. Labels are not unique by contract. */
  details?: FundFact[];
}

const SEBI_DISCLAIMER =
  'SEBI registered. Distributed by Capline Ventures Pvt Ltd (ARN319535).';

function DetailRow({ label, value }: FundFact) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>
      <Text
        className={cn(
          'shrink text-right',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
        style={{ fontWeight: '700' }}
      >
        {value}
      </Text>
    </View>
  );
}

function SebiInfoBanner() {
  const colors = useThemeColors();

  return (
    <View
      accessibilityRole="text"
      className="w-full flex-row items-center gap-space-12 rounded-input border border-semantic-info bg-semantic-info-bg px-space-12 py-space-8"
    >
      <View className="size-6 items-center justify-center rounded-md bg-semantic-info/10">
        <Ionicons
          color={colors.semantic.info}
          name="information-circle"
          size={16}
        />
      </View>
      <Text
        className={cn(
          'min-w-0 flex-1',
          textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-semantic-info',
          }),
        )}
      >
        {SEBI_DISCLAIMER}
      </Text>
    </View>
  );
}

/** Details tab body from Figma `4960:22338`. */
export function FundDetailsContent({
  details = [],
}: FundDetailsContentProps = {}) {
  return (
    <View className="w-full gap-space-16 px-space-16">
      <View className="w-full gap-space-16 rounded-small-card bg-bg-card px-space-16 py-space-24">
        {details.length > 0 ? (
          details.map((item, index) => (
            <View
              key={`${item.label}-${index}`}
              className="w-full gap-space-16"
            >
              <DetailRow {...item} />
              {index < details.length - 1 ? (
                <View className="bg-border-default h-px w-full" />
              ) : null}
            </View>
          ))
        ) : (
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            Fund facts unavailable for this fund.
          </Text>
        )}
      </View>

      <SebiInfoBanner />
    </View>
  );
}
