import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { formatRatePercent } from '@/lib/wealth/benchmarks';
import { Text, View } from 'react-native';

export interface ReturnsComparisonRow {
  key: string;
  label: string;
  /** Effective annual rate, e.g. `0.169`. */
  rate: number;
  /** The subject of the comparison, drawn in the accent colour. */
  highlighted?: boolean;
}

export interface ReturnsComparisonCardProps {
  /** Section heading drawn above the card; replaces the in-card `title`. */
  heading?: string;
  title?: string;
  rows: ReturnsComparisonRow[];
  /** Says where the highlighted figure came from. Sits under the bars. */
  disclosure?: string;
  className?: string;
}

const BASE_DISCLOSURE =
  'Returns shown are annualised & indicative. The comparison rate is a typical market rate, not an offer. Past returns do not guarantee future returns.';

function ComparisonRow({
  row,
  maxRate,
}: {
  row: ReturnsComparisonRow;
  maxRate: number;
}) {
  // Every bar is measured against the same track and the same maximum, so the
  // lengths are actually comparable. The old card drew a 92%-full bar in a
  // 96pt track beside a 16%-full bar in a 156pt track, which made two rates
  // look proportional when they were not.
  const fill = maxRate > 0 ? Math.min(row.rate / maxRate, 1) : 0;

  return (
    <View className="w-full flex-row items-center gap-4">
      <Text
        className={cn(
          'flex-1 font-mulish text-mobile-secondary-text leading-[150%]',
          row.highlighted ? 'text-text-primary' : 'text-text-secondary',
        )}
        numberOfLines={1}
      >
        <Numerals>{row.label}</Numerals>
      </Text>
      <View className="h-2 flex-[2] overflow-hidden rounded-pill bg-bg-elevated">
        <View
          className={cn(
            'h-full rounded-pill',
            row.highlighted ? 'bg-brand-accent' : 'bg-buttons-disabled',
          )}
          // Percentage width: the track is flexed, so a fixed pt width would
          // not follow it across screen sizes.
          style={{ width: `${Math.max(fill * 100, 2)}%` }}
        />
      </View>
      <Text
        className={cn(
          'w-12 text-right text-mobile-secondary-text leading-[150%]',
          row.highlighted
            ? 'font-mulish-bold text-text-link'
            : 'font-mulish text-text-secondary',
        )}
      >
        {formatRatePercent(row.rate)}
      </Text>
    </View>
  );
}

/**
 * A fund's return set against the alternatives, as proportional bars.
 *
 * Every figure is passed in: the fund's rate comes from its own fact sheet and
 * the comparison rates from the shared benchmark constants, so this card cannot
 * quote a number no other screen agrees with.
 */
export function ReturnsComparisonCard({
  heading,
  title,
  rows,
  disclosure,
  className,
}: ReturnsComparisonCardProps) {
  const usable = rows.filter(
    (row) => Number.isFinite(row.rate) && row.rate > 0,
  );
  if (usable.length < 2) return null;

  const maxRate = usable.reduce((max, row) => Math.max(max, row.rate), 0);
  const subject = usable.find((row) => row.highlighted);
  const comparison = usable.find((row) => !row.highlighted);

  const card = (
    <View
      className={cn(
        'w-full gap-4  rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-6',
        className,
      )}
    >
      {heading ? null : (
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title ??
            (subject && comparison
              ? `${subject.label} vs ${comparison.label.toLowerCase()}`
              : 'How this compares')}
        </Text>
      )}

      <View className="w-full gap-2">
        {usable.map((row) => (
          <ComparisonRow key={row.key} maxRate={maxRate} row={row} />
        ))}
      </View>

      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        <Numerals>
          {disclosure ? `${disclosure} ${BASE_DISCLOSURE}` : BASE_DISCLOSURE}
        </Numerals>
      </Text>
    </View>
  );

  if (!heading) return card;
  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {heading}
      </Text>
      {card}
    </View>
  );
}
