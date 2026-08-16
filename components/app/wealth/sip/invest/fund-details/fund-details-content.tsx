import type { FundFact } from '@/api/types/wealth';
import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export interface FundDetailsContentProps {
  /** Arbitrary label/value rows. Labels are not unique by contract. */
  details?: FundFact[];
  /** Headline numbers (size / expense / rating / NAV) the fact sheet omits. */
  stats?: FundFact[];
}

/**
 * The full fact sheet: every `details` row, then any `stats` row the sheet
 * doesn't already carry.
 *
 * `stats` and `details` are two curated lists over one fund, and they overlap —
 * a fund whose sheet already lists NAV must not list it twice. Labels are
 * matched case-insensitively; that is all the two lists share.
 */
function allFacts(details: FundFact[], stats: FundFact[]): FundFact[] {
  const listed = new Set(details.map((row) => row.label.trim().toLowerCase()));
  return [
    ...details,
    ...stats.filter((row) => !listed.has(row.label.trim().toLowerCase())),
  ];
}

const SEBI_DISCLAIMER =
  'SEBI registered. Distributed by Capline Ventures Pvt. Ltd. ARN: 330047';

function DetailRow({ label, value }: FundFact) {
  return (
    <View className="w-full flex-row items-center justify-between gap-12">
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text
        className={cn(
          'shrink text-right',
          'font-mulish text-mobile-body-text leading-[150%] text-text-primary',
        )}
      >
        <Numerals>{value}</Numerals>
      </Text>
    </View>
  );
}

function SebiInfoBanner() {
  const colors = useThemeColors();

  return (
    <View
      accessibilityRole="text"
      className="w-full flex-row items-center gap-3 rounded-input border border-semantic-info bg-semantic-info-bg px-3 py-2"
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
          'font-mulish text-mobile-tertiary-text leading-[150%] text-semantic-info',
        )}
      >
        <Numerals>{SEBI_DISCLAIMER}</Numerals>
      </Text>
    </View>
  );
}

/** Details tab body from Figma `4960:22338`. */
export function FundDetailsContent({
  details = [],
  stats = [],
}: FundDetailsContentProps = {}) {
  const facts = allFacts(details, stats);

  return (
    <View className="w-full gap-4">
      <View className="w-full gap-4 rounded-small-card bg-bg-card px-4 py-6">
        {facts.length > 0 ? (
          facts.map((item, index) => (
            <View key={`${item.label}-${index}`} className="w-full gap-4">
              <DetailRow {...item} />
              {index < facts.length - 1 ? (
                <View className="bg-border-default h-px w-full" />
              ) : null}
            </View>
          ))
        ) : (
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Fund facts unavailable for this fund.
          </Text>
        )}
      </View>

      <SebiInfoBanner />
    </View>
  );
}
