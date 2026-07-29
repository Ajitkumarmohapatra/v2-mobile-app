import {
  AxisTrustLogo,
  IciciTrustLogo,
  SbiTrustLogo,
} from '@/components/app/_shared';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Text, View } from 'react-native';

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const valueClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      <Text className={`${valueClass} text-right`}>{value}</Text>
    </View>
  );
}

function SummaryDivider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function PartnerLogos() {
  return (
    <View className="flex-row items-center">
      <View className="z-[3]">
        <IciciTrustLogo size={16} />
      </View>
      <View className="z-[2]" style={{ marginLeft: -3.594 }}>
        <SbiTrustLogo size={16} />
      </View>
      <View className="z-[1]" style={{ marginLeft: -3.594 }}>
        <AxisTrustLogo size={16} />
      </View>
    </View>
  );
}

export interface InvestmentSummaryCardProps {
  amount: string;
  frequency: string;
  fundName: string;
  bankLabel?: string | null;
  firstPaymentDate?: string | null;
}

/** Investment summary card (`5723:20032`). Values come from the real order. */
export function InvestmentSummaryCard({
  amount,
  frequency,
  fundName,
  bankLabel,
  firstPaymentDate,
}: InvestmentSummaryCardProps) {
  return (
    <View className="w-full rounded-[16px] bg-bg-card px-space-16 py-space-16">
      <View className="w-full gap-space-12">
        <SummaryRow label="Saving amount" value={amount} />
        <SummaryDivider />
        <SummaryRow label="Frequency" value={frequency} />
        <SummaryDivider />
        <SummaryDivider />
        <View className="w-full flex-row items-center justify-between">
          <Text className={labelClass}>Growing in</Text>
          <View className="flex-row items-center gap-space-8">
            <PartnerLogos />
            <Text className={`${valueClass} text-right`}>{fundName}</Text>
          </View>
        </View>
        {bankLabel ? (
          <>
            <SummaryDivider />
            <SummaryRow label="Bank details" value={bankLabel} />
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
