import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import { WITHDRAW_TRACK_DETAILS } from '@/lib/mock/withdraw-data';

function DetailRow({
  label,
  value,
  valueClassName,
  valueSize = 14,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  valueSize?: number;
}) {
  return (
    <>
      <View className="w-full flex-row items-center justify-between">
        <Text className="font-helvetica text-[14px] leading-[100%] text-text-secondary">
          {label}
        </Text>
        <Text
          className={cn(
            'font-helvetica-bold text-text-primary',
            valueClassName,
          )}
          style={{ fontSize: valueSize, lineHeight: valueSize }}
        >
          {value}
        </Text>
      </View>
      <View className="h-px w-full bg-border-subtle" />
    </>
  );
}

/** Withdrawal details card (`4960:26829`). */
export function WithdrawDetailsCard() {
  const details = WITHDRAW_TRACK_DETAILS;

  return (
    <View className="w-full gap-space-8">
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        Details
      </Text>

      <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <DetailRow label="Fund" value={details.fund} />

        <View className="w-full flex-row items-center justify-between">
          <Text className="font-helvetica text-[14px] leading-[100%] text-text-secondary">
            Status
          </Text>
          <Text className="font-helvetica-bold text-[12px] leading-[100%] text-semantic-warning">
            {details.status}
          </Text>
        </View>
        <View className="h-px w-full bg-border-subtle" />

        <DetailRow label="Bank" value={details.bank} />
        <DetailRow label="Transaction ID" value={details.transactionId} />

        <View className="w-full flex-row items-center justify-between">
          <Text className="font-helvetica text-[14px] leading-[100%] text-text-secondary">
            Initiated
          </Text>
          <View className="flex-row items-center gap-space-8">
            <Text className="font-helvetica-bold text-[14px] leading-[100%] text-text-primary">
              {details.initiatedDate}
            </Text>
            <Text className="font-helvetica-bold text-[14px] leading-[100%] text-text-primary">
              {details.initiatedTime}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
