import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { Sparkle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart, type stackDataItem } from 'react-native-gifted-charts';

export interface ComparisonBar {
  value: number;
  investedAmount: number;
  labelLines: [string, string];
  highlighted?: boolean;
}

export interface ComparisonChartProps {
  bars: ComparisonBar[];
  inflationValue: number;
  title?: string;
  className?: string;
}

const CHART_HEIGHT = 187.5;
const BAR_WIDTH = 70;
const BAR_GAP = 24;
/** Local-only gold accent for the BlinkMoney bar (no design token). */
const GOLD = '#C08A2E';
/** Gridline count and easing: <1 exponent packs lines closer near the top. */
const GRID_SECTIONS = 6;
const GRID_EASING = 0.72;

function ComparisonStarIcon({ fill }: { fill: string }) {
  return (
    <View className="size-full items-center justify-center">
      <NativeWindLucideIcon
        color={fill}
        fill={fill}
        icon={Sparkle}
        size={20}
        strokeWidth={0}
      />
    </View>
  );
}

function LegendItem({
  label,
  swatchColor,
  star,
}: {
  label: string;
  swatchColor?: string;
  star?: string;
}) {
  return (
    <View className="flex-row items-center gap-space-4">
      {star ? (
        <NativeWindLucideIcon
          color={star}
          fill={star}
          icon={Sparkle}
          size={12}
          strokeWidth={0}
        />
      ) : (
        <View
          className="rounded-full"
          style={{ backgroundColor: swatchColor, height: 8, width: 8 }}
        />
      )}
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>
    </View>
  );
}

/** Live three-year comparison chart (`5170:24091`). */
export function ComparisonChart({
  bars,
  inflationValue,
  title = 'BlinkMoney vs other investments',
  className,
}: ComparisonChartProps) {
  const colors = useThemeColors();
  const [chartWidth, setChartWidth] = useState(0);

  const safeBars = useMemo(
    () =>
      bars.map((bar) => ({
        ...bar,
        value: Math.max(0, Number.isFinite(bar.value) ? bar.value : 0),
        investedAmount: Math.max(
          0,
          Number.isFinite(bar.investedAmount) ? bar.investedAmount : 0,
        ),
      })),
    [bars],
  );

  const stackData = useMemo<stackDataItem[]>(
    () =>
      safeBars.map((bar) => {
        const principal = Math.min(bar.investedAmount, bar.value);
        const growth = Math.max(0, bar.value - principal);

        return {
          barWidth: BAR_WIDTH,
          disablePress: true,
          stacks: [
            { value: principal, color: colors.bg.elevated },
            {
              value: growth,
              color: colors.brand.decorative,
              borderTopLeftRadius: 4,
              borderTopRightRadius: 4,
              innerBarComponent: bar.highlighted
                ? () => <ComparisonStarIcon fill={GOLD} />
                : undefined,
            },
          ],
          topLabelContainerStyle: {
            height: 22,
            left: -15,
            top: -22,
            width: BAR_WIDTH + 30,
          },
          topLabelComponent: () => (
            <Text
              adjustsFontSizeToFit
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-primary',
              })}
              minimumFontScale={0.65}
              numberOfLines={1}
            >
              {formatSipAmount(bar.value)}
            </Text>
          ),
        };
      }),
    [colors.bg.elevated, colors.brand.decorative, safeBars],
  );

  const safeInflationValue = Math.max(
    0,
    Number.isFinite(inflationValue) ? inflationValue : 0,
  );
  const maxValue = Math.max(
    1,
    safeInflationValue,
    ...safeBars.map((bar) => bar.value),
  );
  const chartMaxValue = maxValue * 1.15;
  const chartKey = `${chartWidth}:${safeInflationValue}:${safeBars
    .map((bar) => `${bar.investedAmount}:${bar.value}`)
    .join('|')}`;

  const axisLabelClass = (highlighted?: boolean) =>
    cn(
      'text-center font-helvetica-bold',
      highlighted && 'capitalize',
      textStyleClassName(mobileTextStyles.secondary, {
        colorClass: highlighted ? undefined : 'text-text-primary',
      }),
    );

  /** Centre the bar group: equal padding either side, fixed gaps between. */
  const barsWidth =
    safeBars.length * BAR_WIDTH + Math.max(0, safeBars.length - 1) * BAR_GAP;
  const sidePadding = Math.max(0, (chartWidth - barsWidth) / 2);

  /**
   * Gridlines at eased fractions of the height so the spacing tightens
   * towards the top of the chart instead of being uniform.
   */
  const gridFractions = Array.from(
    { length: GRID_SECTIONS },
    (_, index) => ((index + 1) / GRID_SECTIONS) ** GRID_EASING,
  );

  return (
    <View
      className={cn(
        'w-full gap-space-8 rounded-small-card border border-border-input bg-bg-card p-space-16',
        className,
      )}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {title}
      </Text>

      <View style={{ gap: 10 }}>
        <View
          className="w-full overflow-hidden"
          style={{ height: CHART_HEIGHT }}
          onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)}
        >
          {chartWidth > 0
            ? gridFractions.map((fraction) => (
                <View
                  key={fraction}
                  pointerEvents="none"
                  style={{
                    borderColor: colors.border.default,
                    borderStyle: 'dashed',
                    borderTopWidth: 1,
                    bottom: fraction * CHART_HEIGHT,
                    left: 0,
                    position: 'absolute',
                    width: chartWidth,
                  }}
                />
              ))
            : null}
          {chartWidth > 0 ? (
            <BarChart
              key={chartKey}
              animationDuration={450}
              barWidth={BAR_WIDTH}
              disablePress
              disableScroll
              endSpacing={sidePadding}
              height={CHART_HEIGHT}
              hideRules
              hideYAxisText
              initialSpacing={sidePadding}
              isAnimated
              maxValue={chartMaxValue}
              noOfSections={GRID_SECTIONS}
              parentWidth={chartWidth}
              spacing={BAR_GAP}
              referenceLine1Config={{
                color: colors.semantic.error,
                dashGap: 4,
                dashWidth: 4,
                labelText: 'Inflation',
                labelTextStyle: {
                  backgroundColor: colors.semantic.errorBg,
                  color: colors.semantic.error,
                  fontSize: 8,
                  lineHeight: 8,
                  padding: 4,
                },
                thickness: 1,
                type: 'dashed',
                width: chartWidth,
                zIndex: 10,
              }}
              referenceLine1Position={safeInflationValue}
              showReferenceLine1
              stackData={stackData}
              width={chartWidth}
              xAxisColor={colors.text.secondary}
              xAxisLabelsHeight={0}
              xAxisThickness={1}
              yAxisLabelWidth={0}
              yAxisThickness={0}
            />
          ) : null}
        </View>

        <View
          className="flex-row items-start"
          style={{ gap: BAR_GAP, paddingHorizontal: sidePadding }}
        >
          {safeBars.map((bar) => {
            const labelStyle = bar.highlighted ? { color: GOLD } : undefined;

            return (
              <View
                key={bar.labelLines.join('-')}
                className="items-center"
                style={{ width: BAR_WIDTH }}
              >
                <Text
                  className={axisLabelClass(bar.highlighted)}
                  style={labelStyle}
                >
                  {bar.labelLines[0]}
                </Text>
                <Text
                  className={axisLabelClass(bar.highlighted)}
                  style={labelStyle}
                >
                  {bar.labelLines[1]}
                </Text>
              </View>
            );
          })}
        </View>
        <View className="flex-row flex-wrap items-center justify-center gap-space-12">
          <LegendItem
            label="Amount invested"
            swatchColor={colors.bg.elevated}
          />
          <LegendItem label="Gains" swatchColor={colors.brand.decorative} />
          <LegendItem label="BlinkMoney" star={GOLD} />
        </View>
      </View>
    </View>
  );
}
