import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

interface DetailItem {
  label: string;
  value: string;
}

const DEFAULT_FUND_DETAILS: DetailItem[] = [
  { label: 'Fund manager', value: 'Diljeet Dosanjh' },
  { label: 'AUM', value: '₹42,568 Cr' },
  { label: 'NAV', value: '₹87.42 (as of today)' },
  { label: 'Inception date', value: '15 May 2008' },
  { label: 'Benchmark', value: 'NIFTY 50 TR Index' },
  { label: 'SEBI category', value: 'Hybrid' },
  { label: 'Expense ratio', value: '1.82%' },
  { label: 'Lock-in', value: 'None' },
  { label: 'Exit load', value: '1% if redeemed < 1yr' },
];

export interface FundDetailsContentProps {
  details?: DetailItem[];
}

const SEBI_DISCLAIMER =
  'SEBI registered. Distributed by Capline Ventures Pvt Ltd (ARN319535).';

function DetailRow({ label, value }: DetailItem) {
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
  details = DEFAULT_FUND_DETAILS,
}: FundDetailsContentProps = {}) {
  return (
    <View className="w-full gap-space-16 px-space-16">
      <View className="w-full gap-space-16 rounded-small-card bg-bg-card px-space-16 py-space-24">
        {details.map((item, index) => (
          <View key={item.label} className="w-full gap-space-16">
            <DetailRow {...item} />
            {index < details.length - 1 ? (
              <View className="bg-border-default h-px w-full" />
            ) : null}
          </View>
        ))}
      </View>

      <SebiInfoBanner />
    </View>
  );
}
