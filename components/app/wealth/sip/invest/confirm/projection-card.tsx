import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { DEFAULT_INVESTMENT_RETURN_RATE } from '@/lib/wealth/benchmarks';
import { Text, View } from 'react-native';

const DEFAULT_RETURN_PERCENT = DEFAULT_INVESTMENT_RETURN_RATE * 100;

const titleClass = cn(
  'min-w-0 flex-1 font-mulish-bold',
  'font-mulish text-mobile-body-text leading-[150%] text-text-primary',
);

const noteTextClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

const footerClass = cn(
  'w-full text-center',
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary',
);

export interface ProjectionCardProps {
  /** Real per-period contribution, e.g. `₹50/day`. */
  contributionLabel: string;
  /** Illustrative future value, e.g. `₹8,50,000`. */
  futureValueLabel: string;
  years: number;
  /**
   * The rate `futureValueLabel` was actually computed at.
   *
   * Required in practice: defaulting it let this card state one rate while the
   * figure above it had been computed at another.
   */
  assumedReturnPercent?: number;
  /** Where that rate came from. Falls back to the generic line when absent. */
  disclosure?: string;
}

/** Future projection card (`5723:20467`). Illustrative only — not a guarantee. */
export function ProjectionCard({
  contributionLabel,
  futureValueLabel,
  years,
  assumedReturnPercent = DEFAULT_RETURN_PERCENT,
  disclosure,
}: ProjectionCardProps) {
  return (
    <View className="w-full gap-4  rounded-xl border border-border-accent bg-bg-card p-4">
      <View className="w-full flex-row items-center gap-2">
        <Text className={titleClass}>
          <Numerals className="font-mulish-bold">{contributionLabel}</Numerals>{' '}
          could grow to
        </Text>
      </View>

      <View className="w-full flex-row items-end gap-2">
        <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-highlighted-text">
          {futureValueLabel}
        </Text>
        <Text className="font-mulish-extrabold text-mobile-tertiary-text leading-[150%] text-text-secondary">
          in <Text className="font-mulish-extrabold">{years}</Text> years
        </Text>
      </View>

      <Text className={noteTextClass}>
        {disclosure ??
          'An illustrative estimate, not a guarantee. Actual returns vary with the market.'}
      </Text>

      <View className="h-px w-full bg-border-subtle" />
      <Text className={footerClass}>
        Assumes ~{assumedReturnPercent}% p.a. returns over{' '}
        <Text className="font-mulish">{years}</Text> years
      </Text>
    </View>
  );
}
