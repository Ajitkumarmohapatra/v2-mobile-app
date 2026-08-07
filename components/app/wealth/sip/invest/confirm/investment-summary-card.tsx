import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

const labelClass =
  'text-text-secondary font-mulish-regular text-mobile-body-text leading-[150%]';

const valueClass =
  'text-text-primary font-mulish-semibold text-mobile-body-text leading-[150%]';

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="w-full flex-row items-center justify-between gap-16">
      <Text className={labelClass}>{label}</Text>
      {typeof value === 'string' ? (
        <Text className={`${valueClass} shrink flex-wrap text-wrap text-right`}>
          {value}
        </Text>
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
  /** Emoji + name of the picked goal. Row is dropped when absent. */
  goal?: string | null;
  fundName: string;
  bankLabel?: string | null;
  bankLogo?: { uri: string } | null;
  firstPaymentDate?: string | null;
}

/** Investment summary card (`5723:20032`). Values come from the real order. */
export function InvestmentSummaryCard({
  amount,
  frequency,
  goal,
  fundName,
  bankLabel,
  bankLogo,
  firstPaymentDate,
}: InvestmentSummaryCardProps) {
  return (
    <View className="w-full rounded-[16px] bg-bg-card px-4 py-5">
      <View className="w-full gap-3">
        <SummaryRow label="Saving amount" value={amount} />
        {goal ? (
          <>
            <SummaryDivider />
            <SummaryRow label="Goal" value={goal} />
          </>
        ) : null}
        <SummaryDivider />
        <SummaryRow label="Frequency" value={frequency} />
        <SummaryDivider />
        <SummaryRow
          label="Growing in"
          value={
            <View className="flex-1 flex-row items-start justify-end">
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
