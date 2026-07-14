import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import {
  ALLOCATION_COLORS,
  FundAllocationDonut,
} from '@/components/app/wealth/sip/invest/fund-details/fund-allocation-donut';

interface AllocationItem {
  label: string;
  percent: number;
  color: string;
}

interface HoldingItem {
  name: string;
  percent: string;
}

const ASSET_ALLOCATION: AllocationItem[] = [
  { label: 'Debt', percent: 30, color: ALLOCATION_COLORS.debt },
  { label: 'Equity', percent: 70, color: ALLOCATION_COLORS.equity },
];

const TOP_HOLDINGS: HoldingItem[] = [
  { name: 'Reliance Industries', percent: '8.2%' },
  { name: 'HDFC Bank', percent: '7.1%' },
  { name: 'Infosys', percent: '6.8%' },
  { name: 'ICICI Bank', percent: '6.3%' },
  { name: 'TCS', percent: '5.9%' },
];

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
        'w-full gap-space-16 rounded-small-card border border-border bg-bg-card p-space-16',
        className,
      )}
    >
      {children}
    </View>
  );
}

function AllocationLegendItem({ label, percent, color }: AllocationItem) {
  return (
    <View className="items-center">
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-primary',
        })}
        style={{ color, fontWeight: '700', marginBottom: -4 }}
      >
        {label}
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontWeight: '700' }}
      >
        {percent}%
      </Text>
    </View>
  );
}

function HoldingRow({ name, percent }: HoldingItem) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-secondary',
        })}
      >
        {name}
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontWeight: '700' }}
      >
        {percent}
      </Text>
    </View>
  );
}

/** Holdings tab body from Figma `4960:22419`. */
export function FundHoldingsContent() {
  return (
    <View className="w-full gap-space-16 px-space-16">
      <InfoCard className="items-center">
        <Text
          className={cn(
            'w-full',
            textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          Asset allocation
        </Text>

        <View className="flex-row gap-space-32">
          {ASSET_ALLOCATION.map((item) => (
            <AllocationLegendItem key={item.label} {...item} />
          ))}
        </View>

        <FundAllocationDonut />

        <Text
          className={cn(
            'w-full',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            }),
          )}
        >
          SEBI standardized riskometer as on May 2025
        </Text>
      </InfoCard>

      <InfoCard>
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Top holdings
        </Text>

        <View className="w-full gap-space-16">
          {TOP_HOLDINGS.map((holding, index) => (
            <View key={holding.name} className="w-full gap-space-16">
              <HoldingRow {...holding} />
              {index < TOP_HOLDINGS.length - 1 ? (
                <View className="bg-border-default h-px w-full" />
              ) : null}
            </View>
          ))}
        </View>
      </InfoCard>
    </View>
  );
}
