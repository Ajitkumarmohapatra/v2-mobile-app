import { IciciTrustLogo } from '@/components/app/_shared';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Text, View } from 'react-native';

import { FundPerformanceChart } from '@/components/app/wealth/sip/invest/fund-details/fund-performance-chart';

const PERIOD_LABELS = ['1 year', '3 year', '5 year', '10 year'] as const;

export interface FundSummaryHeaderProps {
  title?: string;
  category?: string;
  riskProfile?: string;
  returns?: string;
  returnsSuffix?: string;
}

/** Fund hero card from Figma `4960:22274`. */
export function FundSummaryHeader({
  title = 'Insta Pru equit & debt fund',
  category = 'Hybrid',
  riskProfile = 'Aggressive',
  returns = '~14%',
  returnsSuffix = 'p.a.* expected',
}: FundSummaryHeaderProps) {
  return (
    <View className="-mx-space-16 gap-space-16 bg-bg-card p-space-16">
      <View className="w-full flex-row items-center">
        <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
          <IciciTrustLogo size={36} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
              numberOfLines={1}
            >
              {title}
            </Text>
            <View className="flex-row items-center gap-space-8">
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {category}
              </Text>
              <View className="h-3 w-px bg-border-strong" />
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {riskProfile}
              </Text>
            </View>
          </View>
        </View>

        <View className="shrink-0 items-end pl-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-highlighted-text',
            })}
            style={{ marginBottom: -4 }}
          >
            {returns}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {returnsSuffix}
          </Text>
        </View>
      </View>

      <View className="w-full gap-space-8">
        <FundPerformanceChart />
        <View className="w-full flex-row items-center justify-between">
          {PERIOD_LABELS.map((label) => (
            <Text
              key={label}
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {label}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}
