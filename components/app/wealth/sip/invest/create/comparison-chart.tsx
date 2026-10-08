import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { formatRatePercent } from '@/lib/wealth/benchmarks';
import { buildComparisonScale } from '@/lib/wealth/comparison-chart-scale';
import {
  formatCompactSipAmount,
  formatSipAmount,
} from '@/lib/wealth/sip-summary';
import { ChevronDown, ChevronUp, Sparkle } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line } from 'react-native-svg';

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
  summary?: ReactNode;
  projectionDetails?: ReactNode;
  controls?: ReactNode;
  showFundLegend?: boolean;
  /** Render directly inside an existing card without another card surface. */
  embedded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** Horizon the bars project over. Drives the picker's current selection. */
  years?: number;
  /** Horizons offered by the picker. */
  yearOptions?: number[];
  /** Omit to hide the picker; the chart then renders whatever it is handed. */
  onYearsChange?: (years: number) => void;
}

const DEFAULT_YEAR_OPTIONS = [1, 5, 15, 30];

function formatYears(years: number): string {
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}

/**
 * The chart's whole geometry, in one place.
 *
 * Everything drawn below is derived from these plus the measured width — there
 * are no per-label nudges, because a nudge that squares up one device is a
 * misalignment on the next one.
 */
const LAYOUT = {
  /** Band above the plot reserved for value labels, so a tall bar's never clips. */
  valueBand: 26,
  /** The growth region — the part the (unlabelled) percentage scale measures. */
  plotHeight: 168,
  /** Fixed base band below the invested-amount line, holding the principal. */
  plinthHeight: 32,
  /**
   * Widest the plot is allowed to get. Phones fill it; on anything wider the
   * plot centres instead of stretching three bars across a tablet.
   */
  plotMaxWidth: 360,
  /** Gap between the bars' baseline and the x-axis labels. */
  labelGap: 10,
  /** Height reserved for the two-line x-axis labels. */
  labelBlock: 46,
  barMinWidth: 28,
  barMaxWidth: 112,
  /** A bar's share of its column; the remainder becomes the gap to its neighbour. */
  barWidthRatio: 0.84,
  /** Surface gap separating the principal from the growth stacked on it. */
  segmentGap: 2,
  /** Rounded data-end on the growth segment. The principal's base stays square. */
  barRadius: 6,
  /** Distance from a bar's top to its value label. */
  valueGap: 6,
  valueHeight: 18,
  /** Shortest growth segment that still gets drawn, so a tiny gain stays visible. */
  minGrowthHeight: 3,
  /** Growth segment must clear this before the highlight star fits inside it. */
  starMinHeight: 30,
  legendMarker: 14,
} as const;

const CHART_HEIGHT = LAYOUT.valueBand + LAYOUT.plotHeight + LAYOUT.plinthHeight;
const BASELINE_Y = LAYOUT.valueBand + LAYOUT.plotHeight;

/** Local-only gold accent for the BlinkMoney bar (no design token). */
const GOLD = '#FFBD22';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Bar width for a column, wide enough to read and never wider than its column. */
function barWidthFor(columnWidth: number): number {
  const floor = Math.min(LAYOUT.barMinWidth, Math.max(4, columnWidth - 8));
  return Math.max(
    floor,
    Math.min(LAYOUT.barMaxWidth, columnWidth * LAYOUT.barWidthRatio),
  );
}

function LegendItem({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <View className="flex-row items-center" style={{ gap: 6 }}>
      {/* Fixed, centred marker box: dots, stars and rules all share one axis. */}
      <View
        className="items-center justify-center"
        style={{ height: LAYOUT.legendMarker, width: LAYOUT.legendMarker }}
      >
        {children}
      </View>
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
    </View>
  );
}

function ComparisonLegend({ showFund = true }: { showFund?: boolean }) {
  const colors = useThemeColors();

  return (
    <View
      className="w-full flex-row flex-wrap items-center justify-center"
      style={{ columnGap: 16, rowGap: 8 }}
    >
      <LegendItem label="Invested">
        <View
          className="rounded-full"
          style={{
            backgroundColor: colors.bg.elevated,
            borderColor: colors.border.input,
            borderWidth: 1,
            height: 10,
            width: 10,
          }}
        />
      </LegendItem>
      <LegendItem label="Gains">
        <View
          className="rounded-full"
          style={{
            backgroundColor: colors.brand.decorative,
            height: 10,
            width: 10,
          }}
        />
      </LegendItem>
      {showFund ? (
        <LegendItem label="This fund">
          <NativeWindLucideIcon
            color={GOLD}
            fill={GOLD}
            icon={Sparkle}
            size={12}
            strokeWidth={0}
          />
        </LegendItem>
      ) : null}
      <LegendItem label="Inflation">
        <View className="flex-row items-center" style={{ gap: 3 }}>
          <View
            style={{
              backgroundColor: colors.semantic.error,
              height: 2,
              width: 5,
            }}
          />
          <View
            style={{
              backgroundColor: colors.semantic.error,
              height: 2,
              width: 5,
            }}
          />
        </View>
      </LegendItem>
    </View>
  );
}

/** Inline horizon pills keep all existing chart options visible. */
function HorizonPicker({
  onChange,
  options,
  years,
}: {
  onChange: (years: number) => void;
  options: number[];
  years: number;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      className="w-full flex-row flex-wrap gap-2"
    >
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="radio"
          accessibilityLabel={formatYears(option)}
          accessibilityState={{ selected: option === years }}
          className={cn(
            'min-h-10 items-center justify-center rounded-pill border px-4 py-2',
            option === years
              ? 'border-brand-secondary bg-brand-secondary'
              : 'border-border-input bg-bg-card',
          )}
          onPress={() => onChange(option)}
        >
          <Text
            className={cn(
              'font-mulish-bold text-mobile-body-text',
              option === years ? 'text-neutrals-white' : 'text-text-secondary',
            )}
          >
            <Numerals
              className={cn(
                'font-mulish-bold',
                option === years
                  ? 'text-neutrals-white'
                  : 'text-text-secondary',
              )}
            >
              {`${option} yrs`}
            </Numerals>
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Live comparison chart (`5170:24091`). */
export function ComparisonChart({
  bars,
  inflationValue,
  title = 'BlinkMoney vs other investments',
  className,
  summary,
  projectionDetails,
  controls,
  showFundLegend = true,
  embedded = false,
  expanded = true,
  onExpandedChange,
  years,
  yearOptions = DEFAULT_YEAR_OPTIONS,
  onYearsChange,
}: ComparisonChartProps) {
  const colors = useThemeColors();
  const [containerWidth, setContainerWidth] = useState(0);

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

  const scale = useMemo(
    () =>
      buildComparisonScale({
        values: safeBars.map((bar) => bar.value),
        investedAmounts: safeBars.map((bar) => bar.investedAmount),
        referenceValue: Math.max(
          0,
          Number.isFinite(inflationValue) ? inflationValue : 0,
        ),
      }),
    [inflationValue, safeBars],
  );

  if (safeBars.length === 0) return null;

  const plotWidth = Math.max(0, Math.min(containerWidth, LAYOUT.plotMaxWidth));
  const columnWidth = plotWidth / safeBars.length;
  const barWidth = barWidthFor(columnWidth);
  const plotLeft = (containerWidth - plotWidth) / 2;

  /** Pixel offset from the top of the chart for a growth fraction. */
  const yFor = (growth: number) =>
    BASELINE_Y - LAYOUT.plotHeight * (growth / scale.domainMax);

  const referenceY =
    scale.referenceGrowth === null ? null : yFor(scale.referenceGrowth);

  return (
    <View
      className={cn(
        'w-full gap-4',
        !embedded && 'rounded-3xl border border-border-input bg-bg-card p-5',
        className,
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        disabled={!onExpandedChange}
        onPress={() => onExpandedChange?.(!expanded)}
        hitSlop={embedded ? { top: 10, bottom: 10 } : undefined}
        className={cn(
          'flex-row items-center gap-3',
          embedded ? 'min-h-6' : 'min-h-12',
        )}
      >
        <View className="min-w-0 flex-1 gap-1">
          {summary}
          {title ? (
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              {title}
            </Text>
          ) : null}
        </View>
        {onExpandedChange ? (
          <NativeWindLucideIcon
            className="text-text-heading"
            icon={expanded ? ChevronUp : ChevronDown}
            size={22}
          />
        ) : null}
      </Pressable>

      {expanded ? (
        <>
          {controls}
          <View className="border-b border-border-input pb-3">
            <ComparisonLegend showFund={showFundLegend} />
          </View>

          <View
            onLayout={(event: LayoutChangeEvent) =>
              setContainerWidth(event.nativeEvent.layout.width)
            }
          >
            {plotWidth > 0 ? (
              <>
                <View className="flex-row" style={{ height: CHART_HEIGHT }}>
                  {/*
                No y-axis: the percentage scale is unlabelled by design, so the
                plot takes the full card width. The gridlines still sit on the
                scale's real tick values, which is what keeps their spacing even
                and the bar heights comparable.
              */}
                  <View style={{ marginLeft: plotLeft, width: plotWidth }}>
                    {/* Horizontal reference lines only — one per tick, nothing between. */}
                    {scale.ticks.map((tick) => (
                      <View
                        key={tick}
                        pointerEvents="none"
                        style={{
                          backgroundColor:
                            tick === 0
                              ? colors.border.input
                              : colors.border.default,
                          height: 1,
                          left: 0,
                          position: 'absolute',
                          top: yFor(tick),
                          width: plotWidth,
                        }}
                      />
                    ))}

                    <View className="flex-row" style={{ height: CHART_HEIGHT }}>
                      {safeBars.map((bar, index) => {
                        const growth = scale.growths[index] ?? 0;
                        const growthHeight =
                          growth > 0
                            ? Math.max(
                                LAYOUT.minGrowthHeight,
                                LAYOUT.plotHeight * (growth / scale.domainMax),
                              )
                            : 0;
                        const growthTop = BASELINE_Y - growthHeight;
                        const principalHeight = Math.max(
                          0,
                          LAYOUT.plinthHeight *
                            (scale.principalRatios[index] ?? 0) -
                            LAYOUT.segmentGap,
                        );
                        const barLeft = (columnWidth - barWidth) / 2;

                        return (
                          <View
                            accessible
                            accessibilityLabel={`${bar.labelLines.join(' ')}: ${formatSipAmount(
                              bar.value,
                            )}, ${formatRatePercent(growth)} growth`}
                            key={bar.labelLines.join('-')}
                            style={{ height: CHART_HEIGHT, width: columnWidth }}
                          >
                            {/* Confined to its own column, so labels cannot collide. */}
                            <View
                              pointerEvents="none"
                              style={{
                                alignItems: 'center',
                                left: 0,
                                position: 'absolute',
                                right: 0,
                                top: clamp(
                                  growthTop -
                                    LAYOUT.valueGap -
                                    LAYOUT.valueHeight,
                                  0,
                                  CHART_HEIGHT,
                                ),
                              }}
                            >
                              <Text
                                className={cn(
                                  'text-mobile-secondary-text leading-[150%] text-text-primary',
                                  bar.highlighted
                                    ? 'font-mulish-bold'
                                    : 'font-mulish',
                                )}
                                numberOfLines={1}
                              >
                                {formatCompactSipAmount(bar.value)}
                              </Text>
                            </View>

                            {growthHeight > 0 ? (
                              <View
                                style={{
                                  alignItems: 'center',
                                  backgroundColor: bar.highlighted
                                    ? colors.brand.secondary
                                    : colors.brand.decorative,
                                  borderTopLeftRadius: LAYOUT.barRadius,
                                  borderTopRightRadius: LAYOUT.barRadius,
                                  height: growthHeight,
                                  justifyContent: 'center',
                                  left: barLeft,
                                  position: 'absolute',
                                  top: growthTop,
                                  width: barWidth,
                                }}
                              >
                                {bar.highlighted &&
                                growthHeight >= LAYOUT.starMinHeight ? (
                                  <NativeWindLucideIcon
                                    color={GOLD}
                                    fill={GOLD}
                                    icon={Sparkle}
                                    size={20}
                                    strokeWidth={0}
                                  />
                                ) : null}
                              </View>
                            ) : null}

                            {principalHeight > 0 ? (
                              <View
                                style={{
                                  backgroundColor: colors.bg.elevated,
                                  height: principalHeight,
                                  left: barLeft,
                                  position: 'absolute',
                                  top: BASELINE_Y + LAYOUT.segmentGap,
                                  width: barWidth,
                                }}
                              />
                            ) : null}
                          </View>
                        );
                      })}
                    </View>

                    {/*
                  Drawn after the bars: a reference line the bars paint over
                  cannot be read against the ones that clear it.
                */}
                    {referenceY === null ? null : (
                      <Svg
                        height={2}
                        pointerEvents="none"
                        style={{
                          left: 0,
                          position: 'absolute',
                          top: referenceY - 1,
                        }}
                        width={plotWidth}
                      >
                        <Line
                          stroke={colors.semantic.error}
                          strokeDasharray="4 4"
                          strokeWidth={1}
                          x1={0}
                          x2={plotWidth}
                          y1={1}
                          y2={1}
                        />
                      </Svg>
                    )}
                  </View>
                </View>
                <View
                  className="flex-row"
                  style={{
                    borderTopColor: colors.border.default,
                    borderTopWidth: 1,
                    height: LAYOUT.labelBlock,
                    marginLeft: plotLeft,
                    paddingTop: LAYOUT.labelGap,
                    width: plotWidth,
                  }}
                >
                  {safeBars.map((bar) => {
                    const labelClass = cn(
                      'text-mobile-tertiary-text leading-[150%] text-center',
                      bar.highlighted
                        ? 'font-mulish-bold text-text-highlighted-text'
                        : 'font-mulish text-text-primary',
                    );
                    const numeralClass = bar.highlighted
                      ? 'font-mulish-bold text-text-highlighted-text'
                      : 'font-mulish text-text-primary';

                    return (
                      <View
                        key={bar.labelLines.join('-')}
                        style={{ paddingHorizontal: 2, width: columnWidth }}
                      >
                        <Text className={labelClass} numberOfLines={1}>
                          <Numerals className={numeralClass}>
                            {bar.labelLines[0]}
                          </Numerals>
                        </Text>
                        <Text className={labelClass} numberOfLines={2}>
                          <Numerals className={numeralClass}>
                            {bar.labelLines[1]}
                          </Numerals>
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : (
              // Hold the space before the first measure, so nothing jumps into place.
              <View style={{ height: CHART_HEIGHT + LAYOUT.labelBlock }} />
            )}
          </View>

          {onYearsChange && years !== undefined ? (
            <HorizonPicker
              onChange={onYearsChange}
              options={yearOptions}
              years={years}
            />
          ) : null}
          {projectionDetails}
        </>
      ) : null}
    </View>
  );
}
