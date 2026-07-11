import { Card } from '@/components/ui/card/card';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface ComparisonBar {
  label: string;
  value: string;
  /** Green (growth) portion height in px. */
  greenHeight: number;
  /** Grey cap height in px, drawn at the top of the bar. */
  greyHeight: number;
  highlighted?: boolean;
}

export interface ComparisonChartProps {
  title?: string;
  bars?: ComparisonBar[];
  className?: string;
}

const CHART_HEIGHT = 180;

const defaultBars: ComparisonBar[] = [
  { label: 'Bank\nAccount', value: '₹11,000', greenHeight: 42, greyHeight: 17 },
  {
    label: 'Fixed\nDeposit',
    value: '₹49,111',
    greenHeight: 62,
    greyHeight: 25,
  },
  {
    label: 'This Fund\non Blinkmoney',
    value: '₹1,52,983',
    greenHeight: 120,
    greyHeight: 48,
    highlighted: true,
  },
];

/** App component — BlinkMoney vs other investments bar chart (`5170:24091`). */
export function ComparisonChart({
  title = 'BlinkMoney vs other investments',
  bars = defaultBars,
  className,
}: ComparisonChartProps) {
  return (
    <Card
      border
      className={cn('border-border-default gap-space-16', className)}
      padding="md"
    >
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {title}
      </Text>

      <View className="gap-space-8">
        <View
          className="relative flex-row items-end justify-between"
          style={{ height: CHART_HEIGHT }}
        >
          {[0, 1, 2, 3, 4, 5].map((line) => (
            <View
              key={line}
              className="absolute left-0 right-0 h-px bg-border-subtle"
              style={{ top: (CHART_HEIGHT / 5) * line }}
            />
          ))}

          <View
            className="absolute left-0 right-0 flex-row items-center gap-space-4"
            style={{ top: CHART_HEIGHT * 0.32 }}
          >
            <View className="rounded-pill bg-semantic-error-bg px-space-8 py-0.5">
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-semantic-error',
                })}
                style={{ fontSize: 8, lineHeight: 12 }}
              >
                Inflation
              </Text>
            </View>
            <View className="h-px flex-1 border-t border-dashed border-semantic-error" />
          </View>

          {bars.map((bar) => (
            <View key={bar.label} className="flex-1 items-center gap-space-4">
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: bar.highlighted
                    ? 'text-brand-secondary'
                    : 'text-text-secondary',
                })}
                style={{ fontWeight: '700' }}
              >
                {bar.value}
              </Text>
              <View className="w-[64px] overflow-hidden rounded-t-[8px]">
                <View
                  className="w-full bg-[#D9D9D9]"
                  style={{ height: bar.greyHeight }}
                />
                <View
                  className={cn(
                    'relative w-full items-center justify-start pt-space-8',
                    bar.highlighted
                      ? 'bg-brand-secondary'
                      : 'bg-brand-decorative',
                  )}
                  style={{ height: bar.greenHeight }}
                >
                  {bar.highlighted ? (
                    <Text
                      className="text-brand-accent"
                      style={{ fontSize: 20, lineHeight: 20 }}
                    >
                      ✦
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
          ))}
        </View>

        <View className="flex-row items-start justify-between">
          {bars.map((bar) => (
            <Text
              key={bar.label}
              className={cn(
                'flex-1 text-center',
                textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: bar.highlighted
                    ? 'text-brand-secondary'
                    : 'text-text-secondary',
                }),
              )}
              style={bar.highlighted ? { fontWeight: '700' } : undefined}
            >
              {bar.label}
            </Text>
          ))}
        </View>
      </View>
    </Card>
  );
}
