import type {
  InvestmentOrderListItem,
  PendingPayment,
} from '@/api/types/wealth/portfolio.types';
import { FlightCard } from '@/components/app/home/flight-card';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { Numerals } from '@/components/ui-v2/numerals';
import { transactionDetailsRoute } from '@/lib/routes';
import { growMoney, paymentKindLabel } from '@/lib/wealth/grow-dashboard-model';
import { getTransactionDayKey } from '@/lib/wealth/transaction-display';
import { router } from 'expo-router';
import { useMemo, useRef } from 'react';
import { Text, View } from 'react-native';

/**
 * "On its way" — every payment that has left the bank and not yet become
 * units, newest first, each on its own three-stop track.
 *
 * Tapping a card opens that payment's transaction detail. The push waits for
 * `onClosed`: navigating while the sheet is still presented lands the new
 * screen behind a modal that is about to be torn down.
 */
export function TransitDrawer({
  open,
  onClose,
  pending,
  amount,
  orders,
  loading,
  error,
  refreshing,
  retry,
}: {
  open: boolean;
  onClose: () => void;
  /** Undefined while the interim source is still paging. */
  pending: PendingPayment[] | undefined;
  /** The strip's own figure, so the sheet header never disagrees with it. */
  amount: number;
  orders: readonly InvestmentOrderListItem[];
  loading: boolean;
  error: boolean;
  refreshing: boolean;
  retry: () => void;
}) {
  const nextTransaction = useRef<string | null>(null);
  const today = getTransactionDayKey(new Date()) ?? '';
  const sorted = useMemo(
    () =>
      pending
        ? [...pending].sort((a, b) =>
            (b.debitedOn ?? '').localeCompare(a.debitedOn ?? ''),
          )
        : undefined,
    [pending],
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      onClosed={() => {
        const id = nextTransaction.current;
        nextTransaction.current = null;
        if (id) router.push(transactionDetailsRoute(id));
      }}
      maxHeight="screen-lg"
      scrollable
    >
      <View className="gap-4 pb-2">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Text
              accessibilityRole="header"
              className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary"
            >
              On its way
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">
              Paid from your bank, not invested yet
            </Text>
          </View>
          <Text className="shrink-0 font-mulish-bold text-mobile-heading-3 leading-150 text-semantic-info">
            <Numerals className="font-mulish-bold">
              {growMoney(amount)}
            </Numerals>
          </Text>
        </View>

        {sorted === undefined && loading ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            Loading your payments…
          </Text>
        ) : null}
        {sorted === undefined && error ? (
          <>
            <Text className="font-mulish text-mobile-body-text text-text-secondary">
              Payment details couldn&apos;t be refreshed.
            </Text>
            <Button status={refreshing ? 'loading' : 'default'} onPress={retry}>
              Retry
            </Button>
          </>
        ) : null}
        {sorted?.length === 0 ? (
          <Text className="font-mulish text-mobile-body-text leading-150 text-text-secondary">
            Your payment details are updating. Check History for the latest
            status.
          </Text>
        ) : null}

        {sorted?.map((payment) => (
          <FlightCard
            key={payment.transactionId}
            payment={payment}
            kindLabel={paymentKindLabel(payment, orders)}
            today={today}
            onPress={() => {
              nextTransaction.current = payment.transactionId;
              onClose();
            }}
          />
        ))}

        <View className="rounded-xl bg-bg-elevated p-4">
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            Mutual funds don&apos;t invest instantly. Your bank sends the money
            on the day of your instalment, the fund house buys in at the next
            working day&apos;s price, and the exact amount is confirmed a day
            after that. Your money is with the fund house the whole time, and it
            stays in your total throughout — nothing goes missing.
          </Text>
        </View>

        <Button variant="outline" onPress={onClose}>
          Close
        </Button>
      </View>
    </Drawer>
  );
}
