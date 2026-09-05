import { ActivityInvestmentValueRow } from '@/components/app/home/activity-investment-value-row';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import type { ActivityOtherInvestment } from '@/lib/home/activity-model';
import { Layers3 } from 'lucide-react-native';
import { Text, View } from 'react-native';

export function ActivityOtherInvestmentsCard({
  investment,
}: {
  investment: ActivityOtherInvestment;
}) {
  return (
    <View className="w-full gap-3 rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-3">
      <View className="w-full flex-row items-center gap-3">
        <View className="size-10 items-center justify-center rounded-full border border-text-highlighted-text">
          <NativeWindLucideIcon
            className="text-text-highlighted-text"
            icon={Layers3}
            size={18}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
            Other investments
          </Text>
          <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
            Holdings not linked to an investment order
          </Text>
        </View>
      </View>

      <ActivityInvestmentValueRow
        currentValue={investment.currentValue}
        gainPercentage={investment.gainPercentage}
        investedValue={investment.investedValue}
      />
    </View>
  );
}
