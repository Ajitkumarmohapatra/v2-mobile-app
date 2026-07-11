import { Card } from '@/components/ui/card/card';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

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
    <Svg fill="none" height={20} viewBox="0 0 20 20" width={20}>
      <Path
        d="M9.47917 20C9.28819 18.8715 8.78472 17.6563 7.96875 16.3542C7.15278 15.0347 5.98958 13.8108 4.47917 12.6823C2.98611 11.5538 1.49306 10.8333 0 10.5208V9.42708C1.47569 9.07986 2.89063 8.4375 4.24479 7.5C5.61632 6.54514 6.76215 5.3993 7.68229 4.0625C8.61979 2.69097 9.21875 1.3368 9.47917 0H10.5729C10.7292 0.868055 11.0417 1.76215 11.5104 2.68229C11.9792 3.58507 12.5781 4.45312 13.3073 5.28646C14.0538 6.10243 14.8872 6.84028 15.8073 7.5C17.1788 8.47222 18.5764 9.11458 20 9.42708V10.5208C19.0451 10.7118 18.0556 11.1024 17.0313 11.6927C16.0243 12.283 15.0868 12.9861 14.2187 13.8021C13.3507 14.6007 12.6389 15.4427 12.0833 16.3281C11.2674 17.6302 10.7639 18.8542 10.5729 20H9.47917Z"
        fill={fill}
      />
    </Svg>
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
    <Card
      border
      className={cn('gap-space-8 border-border-input', className)}
      padding="md"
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
                  <View
                    className="absolute inset-x-0 bottom-0 top-0 bg-brand-decorative"
                  />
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
    </Card>
  );
}
