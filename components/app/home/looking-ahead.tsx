import { Card } from '@/components/ui-v2/card';
import { growMoney } from '@/lib/wealth/grow-dashboard-model';
import { projectPortfolio } from '@/lib/wealth/projection';
import type { PortfolioProjection } from '@/lib/wealth/total-value-model';
import { Text } from 'react-native';

export function LookingAhead({
  projection,
}: {
  projection: PortfolioProjection;
}) {
  const estimate = projectPortfolio(
    projection.currentValue,
    projection.monthlyContribution,
    1,
  );
  return (
    <Card bg="elevated" className="rounded-xl" contentClassName="gap-2 p-4">
      <Text className="font-mulish-extrabold text-mobile-eyebrow-text uppercase tracking-wide text-text-secondary">
        Looking ahead
      </Text>
      <Text className="font-mulish-bold text-mobile-heading-3 leading-150 text-text-primary">{`A year of this could be about ${growMoney(estimate.total)}*`}</Text>
      <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
        *Illustrated at 12% a year with your current contributions. Returns
        aren&apos;t guaranteed.
      </Text>
    </Card>
  );
}
