import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Card } from '@/components/ui-v2/card';
import { SliderInput } from '@/components/ui-v2/input/slider-input';
import { growMoney } from '@/lib/wealth/grow-dashboard-model';
import {
  GROW_PROJECTION_YEARS,
  projectPortfolio,
} from '@/lib/wealth/projection';
import type {
  AmountValue,
  PortfolioProjection,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

function amountText(value: AmountValue): string {
  return value.kind === 'amount' ? growMoney(value.value) : '—';
}
function ProjectionCard({ projection }: { projection: PortfolioProjection }) {
  const [years, setYears] = useState(3);
  const estimate = projectPortfolio(
    projection.currentValue,
    projection.monthlyContribution,
    years,
  );
  return (
    <Accordion size="custom" variant="custom" className="rounded-none bg-none">
      <AccordionItem value="projection">
        <AccordionTrigger accessibilityLabel="Illustrative portfolio projection">
          <View className="flex min-w-0 flex-row flex-wrap items-start justify-start gap-1">
            <Text className="font-mulish text-mobile-body-text text-text-primary">{`If you keep this up for ${years} ${years === 1 ? 'year' : 'years'}`}</Text>
            <Text className="font-mulish-bold text-mobile-body-text text-text-highlighted-text">
              {growMoney(estimate.total)}
            </Text>
          </View>
        </AccordionTrigger>
        <AccordionContent innerClassName="gap-4 pt-4 w-full" className="w-full">
          <View>
            <View className="w-full flex-row gap-2 rounded-3xl bg-bg-elevated p-px">
              {GROW_PROJECTION_YEARS.map((year) => (
                <Pressable
                  key={year}
                  accessibilityRole="button"
                  accessibilityState={{ selected: years === year }}
                  onPress={() => setYears(year)}
                  className={
                    years === year
                      ? 'flex-1 items-center rounded-3xl bg-text-highlighted-text p-2'
                      : 'flex-1 items-center p-2'
                  }
                >
                  <Text
                    className={
                      years === year
                        ? 'font-mulish-bold text-mobile-body-text text-bg-card'
                        : 'font-mulish-bold text-mobile-body-text text-text-primary'
                    }
                  >{`${year} year${year === 1 ? '' : 's'}`}</Text>
                </Pressable>
              ))}
            </View>
            <SliderInput
              accessibilityLabel="Projection years"
              min={1}
              max={5}
              step={1}
              value={years}
              onValueChange={setYears}
              formatValue={(value) => `${value} years`}
              thumbClassName="bg-bg-elevated"
              trackClassName="bg-bg-page"
              valueClassName="hidden"
            />
          </View>
          <ProjectionLine label="Value today" value={projection.currentValue} />
          <ProjectionLine
            label="You could add"
            value={estimate.contributions}
          />
          <ProjectionLine
            label="Illustrative growth at 12% a year"
            value={estimate.growth}
          />
          <ProjectionLine label="Projected total" value={estimate.total} />
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            One-time investments are counted in today&apos;s value. We
            don&apos;t assume you&apos;ll add another. Illustrative only;
            returns aren&apos;t guaranteed.
          </Text>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
function ProjectionLine({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-mobile-secondary-text text-text-primary">
        {growMoney(value)}
      </Text>
    </View>
  );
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
    returns === null ? '—' : `${returns < 0 ? '−' : '+'}${growMoney(returns)}`;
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
          <View className="flex w-fit flex-row items-end justify-start gap-1">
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
          <ProjectionCard projection={model.projection} />
        </View>
      ) : null}
    </Card>
  );
}
