import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

const labelClass = 'text-text-secondary font-helvetica-regular text-sm';

const valueClass = 'text-text-secondary font-mono-semibold text-sm';

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      {typeof value === 'string' ? (
        <Text className={`${valueClass} text-right`}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

function SummaryDivider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

export interface InvestmentSummaryCardProps {
  amount: string;
  frequency: string;
  fundName: string;
  bankLabel?: string | null;
  bankLogo?: { uri: string } | null;
  firstPaymentDate?: string | null;
}

/** Investment summary card (`5723:20032`). Values come from the real order. */
export function InvestmentSummaryCard({
  amount,
  frequency,
  fundName,
  bankLabel,
  bankLogo,
  firstPaymentDate,
}: InvestmentSummaryCardProps) {
  return (
    <View className="w-full rounded-[16px] bg-bg-card px-space-16 py-space-16">
      <View className="w-full gap-space-12">
        <SummaryRow label="Saving amount" value={amount} />
        <SummaryDivider />
        <SummaryRow label="Frequency" value={frequency} />
        <SummaryDivider />
        <SummaryRow
          label="Growing in"
          value={
            <View className="flex-row items-center gap-1">
              <FundLogo fundName={fundName} />
              <Text className={`${valueClass} text-right`}>{fundName}</Text>
            </View>
          }
        />
        {bankLabel ? (
          <>
            <SummaryDivider />
            <SummaryRow
              label="Bank details"
              value={
                <View className="flex-row items-center gap-1">
                  {bankLogo ? (
                    <Image
                      accessibilityIgnoresInvertColors
                      contentFit="contain"
                      source={bankLogo}
                      style={{ width: 16, height: 16, borderRadius: 8 }}
                    />
                  ) : null}
                  <Text className={`${valueClass} text-right`}>
                    {bankLabel}
                  </Text>
                </View>
              }
            />
          </>
        ) : null}
        <SummaryDivider />
        <SummaryRow label="Mode of payment" value="UPI autopay" />
        {firstPaymentDate ? (
          <>
            <SummaryDivider />
            <SummaryRow label="1st payment date" value={firstPaymentDate} />
          </>
        ) : null}
      </View>
    </View>
  );
}
