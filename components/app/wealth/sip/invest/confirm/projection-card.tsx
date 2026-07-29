import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

import ProjectionCalculator from '@/assets/images/wealth/projection-calculator.svg';

const titleClass = cn(
  'min-w-0 flex-1 font-helvetica-bold',
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-primary',
  }),
);

const noteTextClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const footerClass = cn(
  'w-full text-center',
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-secondary',
  }),
);

export interface ProjectionCardProps {
  /** Real per-period contribution, e.g. `₹50/day`. */
  contributionLabel: string;
  /** Illustrative future value, e.g. `₹8,50,000`. */
  futureValueLabel: string;
  years: number;
  assumedReturnPercent?: number;
}

/** Future projection card (`5723:20467`). Illustrative only — not a guarantee. */
export function ProjectionCard({
  contributionLabel,
  futureValueLabel,
  years,
  assumedReturnPercent = 12,
}: ProjectionCardProps) {
  const colors = useThemeColors();

  return (
    <View className="w-full gap-space-16 rounded-small-card border border-border-accent bg-bg-card p-space-16">
      <View className="w-full flex-row items-center gap-space-8">
        <Text className={titleClass}>{contributionLabel} could grow to</Text>
        <Pressable
          accessibilityRole="button"
          className="shrink-0 flex-row items-center gap-1 rounded-[8px] border border-text-tertiary bg-buttons-secondary px-space-8 py-1"
          onPress={() => {}}
        >
          <ProjectionCalculator height={24} width={24} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
            style={{ fontSize: 16, lineHeight: 24 }}
          >
            Calculator
          </Text>
        </Pressable>
      </View>

      <View className="w-full flex-row items-end gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-text-highlighted-text',
          })}
        >
          {futureValueLabel}
        </Text>
        <Text
          className="font-helvetica-heavy"
          style={{
            ...textStyleProps(mobileTextStyles.tertiary),
            color: colors.text.secondary,
            lineHeight: 26,
          }}
        >
          in {years} years
        </Text>
      </View>

      <Text className={noteTextClass}>
        An illustrative estimate, not a guarantee. Actual returns vary with the
        market.
      </Text>

      <View className="h-px w-full bg-border-subtle" />

      <Text className={footerClass}>
        Assumes ~{assumedReturnPercent}% p.a. returns over {years} years
      </Text>
    </View>
  );
}
