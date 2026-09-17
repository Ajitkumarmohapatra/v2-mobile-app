import type { PendingPayment } from '@/api/types/wealth/portfolio.types';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  growDate,
  growMoney,
  isWeekendDayKey,
} from '@/lib/wealth/grow-dashboard-model';
import { getTransactionDayKey } from '@/lib/wealth/transaction-display';
import { Pressable, Text, View } from 'react-native';

type NodeState = 'done' | 'active' | 'pending';

/** One stop on the three-stop track. Tones: owned = success, moving = info. */
function TrackNode({ state }: { state: NodeState }) {
  return (
    <View
      className={cn(
        'size-3 rounded-full border-2',
        state === 'done' && 'border-semantic-success bg-semantic-success',
        state === 'active' && 'border-semantic-info bg-semantic-info-bg',
        state === 'pending' && 'border-border-strong bg-bg-card',
      )}
    />
  );
}

function TrackRail({ on }: { on: boolean }) {
  return (
    <View
      className={cn('h-0.5 flex-1', on ? 'bg-semantic-info' : 'bg-border')}
    />
  );
}

function etaLine(
  expected: string | null,
  latest: string | null,
  late: boolean,
): { text: string; strong?: string; tail?: string } | null {
  if (late) {
    return latest
      ? {
          text: 'Running late — with you by ',
          strong: latest,
          tail: ' at the latest',
        }
      : { text: 'Running late' };
  }
  if (expected) {
    return {
      text: 'Invested by ',
      strong: expected,
      tail: latest ? ` · ${latest} at the latest` : undefined,
    };
  }
  return latest
    ? { text: 'With you by ', strong: latest, tail: ' at the latest' }
    : null;
}

/**
 * One payment in transit: paid, being bought, invested. The middle stop lights
 * up a day after the debit (the fund house buys at the next working day's
 * price), the last only once units land — which is when the payment leaves
 * this list altogether.
 */
export function FlightCard({
  payment,
  kindLabel,
  today,
  onPress,
}: {
  payment: PendingPayment;
  kindLabel: string;
  /** `YYYY-MM-DD` in IST — passed in so every card agrees on "today". */
  today: string;
  onPress?: () => void;
}) {
  const debitedDay = getTransactionDayKey(payment.debitedOn);
  const paidToday = debitedDay === today;
  const buying = debitedDay !== null && debitedDay < today;
  const eta = etaLine(
    growDate(payment.expectedAllotmentAt),
    growDate(payment.latestAllotmentAt),
    payment.late,
  );
  const weekend = debitedDay ? isWeekendDayKey(debitedDay) : false;

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'w-full gap-3 rounded-xl border p-4',
        payment.late
          ? 'border-semantic-warning bg-semantic-warn-bg'
          : 'border-border bg-bg-card',
        onPress && 'active:opacity-70',
      )}
    >
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-150 text-text-primary">
          <Numerals className="font-mulish-bold">
            {growMoney(payment.amount)}
          </Numerals>
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          {kindLabel}
        </Text>
      </View>

      <View className="w-full flex-row items-center gap-1">
        <TrackNode state="done" />
        <TrackRail on={buying} />
        <TrackNode state={buying ? 'active' : 'pending'} />
        <TrackRail on={false} />
        <TrackNode state="pending" />
      </View>
      <View className="w-full flex-row justify-between">
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          <Numerals>
            {paidToday
              ? 'Paid today'
              : `Paid ${growDate(payment.debitedOn) ?? ''}`.trim()}
          </Numerals>
        </Text>
        <Text
          className={cn(
            'font-mulish text-mobile-tertiary-text leading-150',
            buying
              ? 'font-mulish-bold text-semantic-info'
              : 'text-text-secondary',
          )}
        >
          Getting invested
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-tertiary">
          Invested
        </Text>
      </View>

      {eta ? (
        <Text
          className={cn(
            'font-mulish text-mobile-secondary-text leading-150',
            payment.late ? 'text-semantic-warning' : 'text-text-primary',
          )}
        >
          {eta.text}
          {eta.strong ? (
            <Text className="font-mulish-bold">
              <Numerals className="font-mulish-bold">{eta.strong}</Numerals>
            </Text>
          ) : null}
          {eta.tail ? (
            <Text className="text-text-secondary">
              <Numerals>{eta.tail}</Numerals>
            </Text>
          ) : null}
        </Text>
      ) : null}

      {payment.late ? (
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          Past our usual two to four working days. Your money is with the fund
          house and we&apos;re chasing it.
        </Text>
      ) : weekend ? (
        <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
          Collected on a weekend — markets are shut, so it goes in on the next
          working day.
        </Text>
      ) : null}
    </Pressable>
  );
}
