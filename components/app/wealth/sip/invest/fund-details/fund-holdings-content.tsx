import type { FundAllocation, FundHoldingItem } from '@/api/types/wealth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import {
  ALLOCATION_COLORS,
  FundAllocationDonut,
} from '@/components/app/wealth/sip/invest/fund-details/fund-allocation-donut';

interface AllocationLegendEntry {
  label: string;
  percent: number;
  color: string;
}

export interface FundHoldingsContentProps {
  /** Null when absent or out of range — the chart is hidden, not guessed. */
  allocation?: FundAllocation | null;
  holdings?: FundHoldingItem[];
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
        'w-full gap-space-16 rounded-small-card border border-border bg-bg-card p-space-16',
        className,
      )}
    >
      {children}
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      className={cn(
        'w-full',
        textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        }),
      )}
    >
      {children}
    </Text>
  );
}

function EmptyLine({ children }: { children: string }) {
  return (
    <Text
      className={cn(
        'w-full',
        textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-secondary',
        }),
      )}
    >
      {children}
    </Text>
  );
}

function AllocationLegendItem({
  label,
  percent,
  color,
}: AllocationLegendEntry) {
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

function HoldingRow({ name, percent }: FundHoldingItem) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text
        className={cn(
          'min-w-0 flex-1',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          }),
        )}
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
export function FundHoldingsContent({
  allocation,
  holdings = [],
}: FundHoldingsContentProps) {
  const legend: AllocationLegendEntry[] = allocation
    ? [
        {
          label: 'Debt',
          percent: allocation.debtPercent,
          color: ALLOCATION_COLORS.debt,
        },
        {
          label: 'Equity',
          percent: allocation.equityPercent,
          color: ALLOCATION_COLORS.equity,
        },
      ]
    : [];

  return (
    <View className="w-full gap-space-16 px-space-16">
      <InfoCard className={allocation ? 'items-center' : undefined}>
        <SectionTitle>Asset allocation</SectionTitle>

        {allocation ? (
          <>
            <View className="flex-row gap-space-32">
              {legend.map((item) => (
                <AllocationLegendItem key={item.label} {...item} />
              ))}
            </View>
            <FundAllocationDonut
              debtPercent={allocation.debtPercent}
              equityPercent={allocation.equityPercent}
            />
          </>
        ) : (
          <EmptyLine>Asset allocation unavailable for this fund.</EmptyLine>
        )}
      </InfoCard>

      <InfoCard>
        <SectionTitle>Top holdings</SectionTitle>

        {holdings.length > 0 ? (
          <View className="w-full gap-space-16">
            {holdings.map((holding, index) => (
              <View
                key={`${holding.name}-${index}`}
                className="w-full gap-space-16"
              >
                <HoldingRow {...holding} />
                {index < holdings.length - 1 ? (
                  <View className="bg-border-default h-px w-full" />
                ) : null}
              </View>
            ))}
          </View>
        ) : (
          <EmptyLine>Holdings unavailable for this fund.</EmptyLine>
        )}
      </InfoCard>
    </View>
  );
}
