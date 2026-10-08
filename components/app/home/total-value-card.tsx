import { ProjectionCalculator } from '@/components/app/home/projection-calculator';
import { Card } from '@/components/ui-v2/card';

import { growMoney } from '@/lib/wealth/grow-dashboard-model';
import type {
  AmountValue,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { type ReactNode } from 'react';
import { Text, View } from 'react-native';

function amountText(value: AmountValue): string {
  return value.kind === 'amount' ? growMoney(value.value) : '—';
}
export function TotalValueCard({
  model,
  transit,
}: {
  model: TotalValueModel;
  transit?: ReactNode;
}) {
  const returns = model.returns.kind === 'amount' ? model.returns.value : null;
  const returnsText =
    returns === null ? '—' : `${returns < 0 ? '-' : '+'}${growMoney(returns)}`;
  return (
    <Card bg="card" className="rounded-xl" contentClassName="gap-4 p-4">
      <View className="w-full gap-0">
        <Text className="font-mulish-bold text-mobile-eyebrow-text uppercase leading-[100%] tracking-wide text-text-secondary">
          Total value
        </Text>
        <Text
          className="font-mulish-bold text-[3rem] leading-[120%] text-text-primary"
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {amountText(model.totalValue)}
        </Text>
      </View>
      {transit}
      <View className="w-full flex-row border-y border-border py-4">
        <View className="min-w-0 flex-1 gap-1 border-r border-border pr-3">
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            Invested
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
            {amountText(model.invested)}
          </Text>
        </View>
        <View className="min-w-0 flex-1 gap-1 pl-3">
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            Total returns
          </Text>
          <View className="flex w-fit flex-row items-center justify-start gap-1">
            <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
              {returnsText}
            </Text>
            <Text
              className={
                returns !== null && returns < 0
                  ? 'font-mulish-bold text-mobile-secondary-text text-semantic-error'
                  : 'font-mulish-bold text-mobile-secondary-text text-text-link'
              }
            >
              {model.gainPct === null ? '' : `${model.gainPct.toFixed(2)}%`}
            </Text>
          </View>
        </View>
      </View>
      {model.projection ? (
        <View className="w-full rounded-xl">
          <ProjectionCalculator projection={model.projection} />
        </View>
      ) : null}
    </Card>
  );
}
