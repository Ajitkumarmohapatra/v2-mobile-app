import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

const FUND_MANAGER_AVATAR = require('@/assets/images/wealth/fund-manager-avatar.png');
const RISK_METER_IMAGE = require('@/assets/images/wealth/risk-meter.png');

interface StatItem {
  label: string;
  value: string;
}

const DEFAULT_ABOUT =
  'A hybrid fund blending equity growth with debt stability. Good for ' +
  'first-time investors who want growth with a safety cushion.';

const DEFAULT_MANAGER = {
  name: 'Diljeet Dosanjh',
  bio: '30+ yrs managing funds · ICICI Pru',
  yearsExp: 30,
};

const FUND_STATS: StatItem[] = [
  { label: 'Fund house', value: 'ICICI Pru' },
  { label: 'Category', value: 'Hybrid' },
  { label: 'Minimum SIP', value: '₹100/day' },
  { label: 'Exit load', value: '1% < 1yr' },
];

export interface FundOverviewContentProps {
  about?: string;
  manager?: { name: string; bio: string; yearsExp: number };
  stats?: StatItem[];
}

function InfoCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'w-full gap-1 rounded-small-card border border-border bg-bg-card p-space-16',
        className,
      )}
    >
      {children}
    </View>
  );
}

function StatCard({ label, value }: StatItem) {
  return (
    <InfoCard>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontWeight: '700' }}
      >
        {value}
      </Text>
    </InfoCard>
  );
}

/** Overview tab body from Figma `4960:22276`. */
export function FundOverviewContent({
  about = DEFAULT_ABOUT,
  manager = DEFAULT_MANAGER,
  stats = FUND_STATS,
}: FundOverviewContentProps = {}) {
  return (
    <View className="w-full gap-space-16 px-space-16">
      <InfoCard>
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          About this fund
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          {about}
        </Text>
      </InfoCard>

      <InfoCard>
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Fund manager
        </Text>
        <View className="w-full flex-row items-center gap-space-8">
          <Image
            accessibilityIgnoresInvertColors
            contentFit="cover"
            source={FUND_MANAGER_AVATAR}
            style={{ width: 36, height: 36, borderRadius: 18 }}
          />
          <View className="min-w-0 flex-1 gap-1">
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
              style={{ fontWeight: '700' }}
            >
              {manager.name}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {manager.bio}
            </Text>
          </View>
          <View className="items-center rounded-button bg-brand-accent/30 px-space-8 py-1">
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-highlighted-text',
              })}
            >
              {manager.yearsExp}+
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-text-primary',
              })}
            >
              YRS EXP.
            </Text>
          </View>
        </View>
      </InfoCard>

      <InfoCard className="gap-space-16">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Risk meter
        </Text>
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="SEBI riskometer gauge"
          contentFit="contain"
          source={RISK_METER_IMAGE}
          style={{ width: '100%', height: 197 }}
        />
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          SEBI standardized riskometer as on May 2025
        </Text>
      </InfoCard>

      <View className="w-full flex-row flex-wrap gap-space-8">
        {stats.map((stat) => (
          <View key={stat.label} className="w-[48%]">
            <StatCard {...stat} />
          </View>
        ))}
      </View>
    </View>
  );
}
