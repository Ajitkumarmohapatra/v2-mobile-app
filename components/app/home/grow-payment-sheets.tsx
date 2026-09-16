import type {
  FailedPayment,
  PendingPayment,
  WithdrawalInProgress,
} from '@/api/types/wealth/portfolio.types';
import { FlightCard } from '@/components/app/home/flight-card';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { transactionDetailsRoute } from '@/lib/routes';
import { growDate, growMoney } from '@/lib/wealth/grow-dashboard-model';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

export type GrowSheet = 'transit' | 'failed' | 'withdrawal' | null;
export function GrowStrip({
  title,
  subtitle,
  tone = 'info',
  onPress,
}: {
  title: string;
  subtitle?: string | null;
  tone?: 'info' | 'error';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={
        tone === 'error'
          ? 'w-full flex-row items-center gap-3 rounded-xl bg-semantic-error-bg p-3'
          : 'w-full flex-row items-center gap-3 rounded-xl bg-semantic-info-bg p-3'
      }
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary">
          {title}
        </Text>
        {subtitle ? (
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <NativeWindLucideIcon
        icon={ChevronRight}
        size={18}
        className={
          tone === 'error' ? 'text-semantic-error' : 'text-semantic-info'
        }
      />
    </Pressable>
  );
}
const FAILURE_COPY: Record<FailedPayment['code'], string> = {
  insufficient_funds: "Your bank didn't have enough balance",
  mandate_cancelled: 'Your bank cancelled the autopay',
  other: "This payment didn't go through",
};
function sheetTitle(sheet: GrowSheet, legacyFailures: boolean): string {
  if (sheet === 'transit') return 'On its way';
  if (sheet === 'failed')
    return legacyFailures ? 'Failed payments' : 'Needs you';
  return 'On its way to you';
}

export function GrowPaymentSheets({
  sheet,
  open,
  onClose,
  pending,
  failed,
  withdrawals,
  loading,
  refreshing,
  error,
  retry,
  legacyFailures,
}: {
  sheet: GrowSheet;
  open: boolean;
  onClose: () => void;
  pending?: PendingPayment[];
  failed?: FailedPayment[];
  withdrawals?: WithdrawalInProgress[];
  loading: boolean;
  refreshing: boolean;
  error: boolean;
  retry: () => void;
  legacyFailures: boolean;
}) {
  const nextTransaction = useRef<string | null>(null);
  const openTransaction = (id: string) => {
    nextTransaction.current = id;
    onClose();
  };
  const sheetData = { transit: pending, failed, withdrawal: withdrawals };
  const ready = sheet !== null && sheetData[sheet] !== undefined;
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
    >
      <View className="gap-4 pb-2">
        <Text
          accessibilityRole="header"
          className="font-mulish-bold text-mobile-heading-2 text-text-primary"
        >
          {sheetTitle(sheet, legacyFailures)}
        </Text>
        {!ready && loading ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            Loading your payments…
          </Text>
        ) : null}
        {!ready && error ? (
          <>
            <Text className="font-mulish text-mobile-body-text text-text-secondary">
              Payment details couldn&apos;t be refreshed.
            </Text>
            <Button status={refreshing ? 'loading' : 'default'} onPress={retry}>
              Retry
            </Button>
          </>
        ) : null}
        {sheet === 'transit'
          ? pending?.map((payment) => (
              <FlightCard
                key={payment.transactionId}
                payment={payment}
                onOpen={() => openTransaction(payment.transactionId)}
              />
            ))
          : null}
        {sheet === 'transit' && pending?.length === 0 ? (
          <Text className="font-mulish text-mobile-body-text text-text-secondary">
            Your payment details are updating. Check History for the latest
            status.
          </Text>
        ) : null}
        {sheet === 'failed' && legacyFailures ? (
          <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">
            These are failed payments in your history. Open a payment to see its
            latest details.
          </Text>
        ) : null}
        {sheet === 'failed'
          ? failed?.map((payment) => (
              <View
                key={payment.transactionId}
                className="gap-3 rounded-xl bg-semantic-error-bg p-4"
              >
                <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
                  {growMoney(payment.amount)}
                </Text>
                <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
                  {FAILURE_COPY[payment.code]}
                </Text>
                {growDate(payment.failedOn) ? (
                  <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
                    {growDate(payment.failedOn)}
                  </Text>
                ) : null}
                <Button
                  variant="outline"
                  onPress={() => openTransaction(payment.transactionId)}
                >
                  View payment
                </Button>
              </View>
            ))
          : null}
        {sheet === 'withdrawal'
          ? withdrawals?.map((withdrawal) => (
              <View
                key={withdrawal.redemptionOrderId}
                className="gap-3 rounded-xl bg-bg-elevated p-4"
              >
                <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
                  {growMoney(withdrawal.amount)}
                </Text>
                <Text className="font-mulish text-mobile-body-text text-text-secondary">
                  {withdrawal.stage === 'requested'
                    ? 'Requested → Sold → In your bank'
                    : 'Requested ✓ → Sold ✓ → In your bank'}
                </Text>
                {withdrawal.expectedCreditOn ? (
                  <Text className="font-mulish-bold text-mobile-body-text text-text-primary">{`In your bank by ${growDate(withdrawal.expectedCreditOn)}`}</Text>
                ) : null}
                {withdrawal.stage === 'credited' ? (
                  <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
                    The fund reports completion. Check your bank account for the
                    credit.
                  </Text>
                ) : null}
                {withdrawal.transactionId ? (
                  <Button
                    variant="outline"
                    onPress={() =>
                      withdrawal.transactionId &&
                      openTransaction(withdrawal.transactionId)
                    }
                  >
                    View withdrawal
                  </Button>
                ) : null}
              </View>
            ))
          : null}
        <Button variant="outline" onPress={onClose}>
          Close
        </Button>
      </View>
    </Drawer>
  );
}
