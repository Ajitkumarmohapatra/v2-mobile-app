import type { PendingPayment } from '@/api/types/wealth/portfolio.types';
import { Button } from '@/components/ui-v2/button';
import { growDate, growMoney } from '@/lib/wealth/grow-dashboard-model';
import { Text, View } from 'react-native';

function allotmentLabel(
  expected: string | null,
  latest: string | null,
  late: boolean,
): string | null {
  if (!expected && !latest) return null;
  if (late)
    return latest
      ? `Running late — with you by ${latest} at the latest`
      : 'Running late';
  return [
    expected ? `Invested by ${expected}` : null,
    latest ? `${latest} at the latest` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function FlightCard({
  payment,
  onOpen,
}: {
  payment: PendingPayment;
  onOpen: () => void;
}) {
  const expected = growDate(payment.expectedAllotmentAt);
  const latest = growDate(payment.latestAllotmentAt);
  const estimate = allotmentLabel(expected, latest, payment.late);
  const day = payment.debitedOn
    ? new Date(payment.debitedOn).toLocaleDateString('en-US', {
        weekday: 'long',
        timeZone: 'Asia/Kolkata',
      })
    : null;
  return (
    <View
      className={
        payment.late
          ? 'gap-3 rounded-xl border border-semantic-warning bg-semantic-warn-bg p-4'
          : 'gap-3 rounded-xl border border-border bg-bg-card p-4'
      }
    >
      <View className="flex-row justify-between gap-3">
        <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
          {growMoney(payment.amount)}
        </Text>
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          {growDate(payment.debitedOn)}
        </Text>
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-mulish-bold text-mobile-tertiary-text text-semantic-success">
          Paid ✓
        </Text>
        <Text className="font-mulish-bold text-mobile-tertiary-text text-semantic-info">
          Getting invested
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text text-text-tertiary">
          Invested
        </Text>
      </View>
      {estimate ? (
        <Text className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary">
          {estimate}
        </Text>
      ) : null}
      {day === 'Saturday' || day === 'Sunday' ? (
        <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">{`Collected on a ${day} — markets are shut.`}</Text>
      ) : null}
      <Button size="sm" variant="outline" onPress={onOpen}>
        View payment
      </Button>
    </View>
  );
}
