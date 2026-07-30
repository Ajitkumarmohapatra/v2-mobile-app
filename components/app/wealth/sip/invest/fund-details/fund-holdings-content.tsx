import type { FundHoldingItem } from '@/api/types/wealth';
import { cn } from '@/lib/utils';
import type { AllocationSlice } from '@/lib/wealth/fund-allocation';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { FundAllocationDonut } from '@/components/app/wealth/sip/invest/fund-details/fund-allocation-donut';

type AllocationLegendEntry = Pick<
  AllocationSlice,
  'label' | 'percent' | 'color'
>;

export interface FundHoldingsContentProps {
  /**
   * The fund's asset split. Empty when neither the fact sheet nor the fund
   * list published one — the chart is hidden, never guessed.
   */
  allocation?: AllocationSlice[];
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
        'font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary',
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
        'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary',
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
        className="font-helvetica text-mobile-secondary-text leading-[12px] text-text-primary"
        style={{ color, fontWeight: '700', marginBottom: -4 }}
      >
        {label}
      </Text>
      <Text
        className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary"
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
          'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary',
        )}
      >
        {name}
      </Text>
      <Text
        className="font-helvetica text-mobile-body-text leading-[14px] text-text-primary"
        style={{ fontWeight: '700' }}
      >
        {percent}
      </Text>
    </View>
  );
}

/** Holdings tab body from Figma `4960:22419`. */
export function FundHoldingsContent({
  allocation = [],
  holdings = [],
}: FundHoldingsContentProps) {
  const hasAllocation = allocation.length > 0;
  const legend: AllocationLegendEntry[] = allocation;

  return (
    <View className="w-full gap-space-16">
      <InfoCard className={hasAllocation ? 'items-center' : undefined}>
        <SectionTitle>Asset allocation</SectionTitle>

        {hasAllocation ? (
          <>
            <View className="flex-row flex-wrap justify-center gap-space-32">
              {/* Spread out, not `{...item}`: a slice carries its own `key`
                  field, which React reads as the list key when spread. */}
              {legend.map((item) => (
                <AllocationLegendItem
                  key={item.label}
                  color={item.color}
                  label={item.label}
                  percent={item.percent}
                />
              ))}
            </View>
            <FundAllocationDonut slices={allocation} />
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
