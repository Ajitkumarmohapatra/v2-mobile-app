import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

import AntDesign from '@expo/vector-icons/AntDesign';

const titleClass = cn(
  'min-w-0 flex-1 font-helvetica-bold',
  'font-helvetica text-mobile-body-text leading-[14px] text-text-primary',
);

const noteTextClass =
  'font-helvetica text-mobile-secondary-text leading-[12px] text-text-secondary';

const footerClass = cn(
  'w-full text-center',
  'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary',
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
  assumedReturnPercent = 12,
  disclosure,
}: ProjectionCardProps) {
  const colors = useThemeColors();

  return (
    <View className="w-full gap-space-16 rounded-small-card border border-border-accent bg-bg-card p-space-16">
      <View className="w-full flex-row items-center gap-space-8">
        <Text className={titleClass}>
          <Numerals className="font-mono-bold">{contributionLabel}</Numerals>{' '}
          could grow to
        </Text>
        <Pressable
          accessibilityRole="button"
          className="shrink-0 flex-row items-center gap-1 rounded-[8px] border border-text-tertiary bg-buttons-secondary px-space-8 py-1"
          onPress={() => {}}
        >
          <AntDesign color={colors.text.primary} name="calculator" size={24} />
          <Text className="font-helvetica text-[16px] text-mobile-body-text leading-[14px] leading-[16px] text-text-primary">
            Calculator
          </Text>
        </Pressable>
      </View>

      <View className="w-full flex-row items-end gap-space-8">
        <Text className="font-mono-bold text-mobile-h1-nos-only leading-[32px] text-text-highlighted-text">
          {futureValueLabel}
        </Text>
        <Text className="font-helvetica-heavy text-mobile-tertiary-text leading-[10px] text-text-secondary">
          in <Text className="font-mono-extrabold">{years}</Text> years
        </Text>
      </View>

      <Text className={noteTextClass}>
        {disclosure ??
          'An illustrative estimate, not a guarantee. Actual returns vary with the market.'}
      </Text>

      <View className="h-px w-full bg-border-subtle" />

      {/*
        `~{rate}% p.a.` is the app's one Helvetica figure — only the horizon
        beside it is set in mono.
      */}
      <Text className={footerClass}>
        Assumes ~{assumedReturnPercent}% p.a. returns over{' '}
        <Text className="font-mono">{years}</Text> years
      </Text>
    </View>
  );
}
