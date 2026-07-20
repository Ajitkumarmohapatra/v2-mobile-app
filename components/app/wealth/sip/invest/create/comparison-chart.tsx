import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Sparkle } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

export interface ComparisonBar {
  value: string;
  labelLines: [string, string];
  /** Full bar height in px (green column; grey overlays the bottom). */
  totalHeight: number;
  highlighted?: boolean;
}

export interface ComparisonChartProps {
  title?: string;
  bars?: ComparisonBar[];
  className?: string;
}

/** Graph frame height from Figma `5170:24095`. */
const CHART_HEIGHT = 187.5;
const BAR_WIDTH = 70;
/** Grey principal overlay height — identical on every bar (`5170:24124`). */
const GREY_OVERLAY = 48;
/**
 * Dashed grid lines inside the 180px grid group (`5170:24096`).
 * Measured from the top of the graph area.
 */
const GRID_LINE_YS = [0.5, 30.5, 60.5, 90.5, 120.5, 150.5, 180.5];
/** Red inflation line replaces the grid line at this y. */
const INFLATION_Y = 60.5;
/** Inflation pill top offset inside the graph (`5170:24126`). */
const INFLATION_PILL_TOP = 51.5;

const defaultBars: ComparisonBar[] = [
  { value: '₹11,000', labelLines: ['Bank', 'Account'], totalHeight: 58.826 },
  { value: '₹49,111', labelLines: ['Fixed', 'Deposit'], totalHeight: 86.743 },
  {
    value: '₹1,52,983',
    labelLines: ['This fund', 'on Blinkmoney'],
    totalHeight: 168,
    highlighted: true,
  },
];

function ComparisonStarIcon({ fill }: { fill: string }) {
  return (
    <NativeWindLucideIcon
      color={fill}
      fill={fill}
      icon={Sparkle}
      size={20}
      strokeWidth={0}
    />
  );
}

function ChartGrid({
  chartWidth,
  inflationColor,
}: {
  chartWidth: number;
  inflationColor: string;
}) {
  return (
    <Svg
      height={CHART_HEIGHT}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0 }}
      width={chartWidth || '100%'}
    >
      {GRID_LINE_YS.filter((y) => y !== INFLATION_Y).map((y) => (
        <Line
          key={y}
          stroke="#D1D1D1"
          strokeDasharray="4 4"
          strokeWidth={1}
          x1={0}
          x2={chartWidth}
          y1={y}
          y2={y}
        />
      ))}
      <Line
        stroke={inflationColor}
        strokeDasharray="4 4"
        strokeWidth={1}
        x1={0}
        x2={chartWidth}
        y1={INFLATION_Y}
        y2={INFLATION_Y}
      />
    </Svg>
  );
}

/** App component — BlinkMoney vs other investments bar chart (`5170:24091`). */
export function ComparisonChart({
  title = 'BlinkMoney vs other investments',
  bars = defaultBars,
  className,
}: ComparisonChartProps) {
  const colors = useThemeColors();
  const [chartWidth, setChartWidth] = useState(0);

  const axisLabelClass = (highlighted?: boolean) =>
    cn(
      'text-center font-mulish-bold',
      highlighted && 'capitalize',
      textStyleClassName(mobileTextStyles.secondary, {
        colorClass: highlighted ? 'text-semantic-warning' : 'text-text-primary',
      }),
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
          className="relative border-b border-text-secondary"
          style={{ height: CHART_HEIGHT }}
          onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)}
        >
          {chartWidth > 0 ? (
            <ChartGrid
              chartWidth={chartWidth}
              inflationColor={colors.semantic.error}
            />
          ) : null}

          <View
            className="absolute left-0 z-10 rounded-[4px] bg-semantic-error-bg p-space-4"
            style={{ top: INFLATION_PILL_TOP }}
          >
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-semantic-error',
              })}
              style={{ fontSize: 8, lineHeight: 10 }}
            >
              Inflation
            </Text>
          </View>

          <View className="absolute inset-x-0 bottom-0 flex-row items-end justify-between">
            {bars.map((bar) => (
              <View
                key={bar.value}
                className="flex-1 items-center"
                style={{ gap: 4 }}
              >
                <Text
                  className={cn(
                    'text-center font-mulish-bold',
                    textStyleClassName(mobileTextStyles.secondary, {
                      colorClass: 'text-text-primary',
                    }),
                  )}
                >
                  {bar.value}
                </Text>

                <View
                  className="relative overflow-hidden rounded-t-[4px]"
                  style={{ height: bar.totalHeight, width: BAR_WIDTH }}
                >
                  <View className="absolute inset-x-0 bottom-0 top-0 bg-brand-decorative" />
                  <View
                    className="absolute inset-x-0 bottom-0 bg-[#D9D9D9]"
                    style={{ height: GREY_OVERLAY }}
                  />
                  {bar.highlighted ? (
                    <View
                      className="absolute items-center"
                      style={{ left: (BAR_WIDTH - 20) / 2, top: 15.5 }}
                    >
                      <ComparisonStarIcon fill={colors.semantic.warning} />
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </View>

        <View className="flex-row items-start justify-between">
          {bars.map((bar) => (
            <View key={bar.value} className="flex-1 items-center">
              <Text className={axisLabelClass(bar.highlighted)}>
                {bar.labelLines[0]}
              </Text>
              <Text className={axisLabelClass(bar.highlighted)}>
                {bar.labelLines[1]}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
