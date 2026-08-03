import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import { WITHDRAW_TRACK_DETAILS } from '@/lib/mock/withdraw-data';

function DetailRow({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <>
      <View className="w-full flex-row items-center justify-between">
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {label}
        </Text>
        <Text
          className={cn(
            'font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary',
            valueClassName,
          )}
        >
          <Numerals className="font-mulish-bold">{value}</Numerals>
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
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Details
      </Text>

      <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <DetailRow label="Fund" value={details.fund} />

        <View className="w-full flex-row items-center justify-between">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Status
          </Text>
          <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-semantic-warning">
            {details.status}
          </Text>
        </View>
        <View className="h-px w-full bg-border-subtle" />

        <DetailRow label="Bank" value={details.bank} />
        <DetailRow label="Transaction ID" value={details.transactionId} />

        <View className="w-full flex-row items-center justify-between">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Initiated
          </Text>
          <View className="flex-row items-center gap-space-8">
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
              {details.initiatedDate}
            </Text>
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
              {details.initiatedTime}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
