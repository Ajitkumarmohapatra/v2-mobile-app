import { CollapsibleCard } from '@/components/app/wealth/sip/invest/confirm/collapsible-card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useHaptics } from '@/lib/haptics';
import { logError } from '@/lib/observability';
import * as Clipboard from 'expo-clipboard';
import { Check, Copy, FileText } from 'lucide-react-native';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, Text, View } from 'react-native';

/** How long the copy button stays in its "copied" state before reverting. */
const COPIED_RESET_MS = 2000;

function DetailRow({
  label,
  value,
  children,
}: {
  label: string;
  /** Plain value. Ignored when `children` renders the value instead. */
  value?: string;
  children?: ReactNode;
}) {
  return (
    <View className="w-full flex-row items-start justify-between gap-4 py-3">
      <Text className="max-w-[42%] shrink font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      {children ?? (
        <Text className="min-w-0 flex-1 text-right font-mulish text-mobile-body-text leading-[150%] text-text-primary">
          <Numerals>{value ?? ''}</Numerals>
        </Text>
      )}
    </View>
  );
}

export interface SipDetailsCardProps {
  /** The order this screen is about. Always present — it addressed the screen. */
  orderId: string;
  /** `₹150 • Daily`. */
  amountLabel: string;
  fundName: string | null;
  /** Backend's next payment date, formatted. Null when it published none. */
  nextPaymentDate: string | null;
  /** First payment + 3 working days. Null when the payment date is unknown. */
  unitAllocationDate: string | null;
  /** Masked funding account, e.g. `•••• 1234`. Null when the bank is unread. */
  bankLabel: string | null;
  /** Free-text goal saved with the order, emoji included. Null when none. */
  goalLabel: string | null;
  title?: string;
}

/**
 * The order's own record, folded into the result screen rather than parked
 * behind a navigation step: after a SIP goes live the details are what gets
 * screenshotted, and the order ID is what gets quoted to support.
 *
 * Every row is dropped when its value is unknown. A details card is read as a
 * receipt, so an em-dash in place of a debit date would be read as a fact about
 * the order rather than as a gap in what the backend has published.
 */
export function SipDetailsCard({
  orderId,
  amountLabel,
  fundName,
  nextPaymentDate,
  unitAllocationDate,
  bankLabel,
  goalLabel,
  title = 'SIP details',
}: SipDetailsCardProps) {
  const { success } = useHaptics();
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const copyOrderId = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(orderId);
    } catch (error) {
      // A failed write must not leave a tick on screen claiming the clipboard
      // holds an order ID it does not.
      logError('sip order id copy failed', error);
      return;
    }

    success();
    setCopied(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
  }, [orderId, success]);

  /**
   * Built as a list rather than as markup so a row whose value the backend did
   * not publish is absent entirely — no label, no separator, no gap.
   */
  const rows: { key: string; node: ReactNode }[] = [
    {
      key: 'order-id',
      node: (
        <DetailRow label="Order ID">
          <View className="min-w-0 flex-1 flex-row items-center justify-end gap-2">
            <Text
              className="min-w-0 shrink text-right font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
              numberOfLines={1}
            >
              <Numerals>{orderId}</Numerals>
            </Text>
            <Pressable
              accessibilityLabel={copied ? 'Order ID copied' : 'Copy order ID'}
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => void copyOrderId()}
            >
              <NativeWindLucideIcon
                className={
                  copied ? 'text-semantic-success' : 'text-text-secondary'
                }
                icon={copied ? Check : Copy}
                size={16}
              />
            </Pressable>
          </View>
        </DetailRow>
      ),
    },
    { key: 'amount', node: <DetailRow label="Amount" value={amountLabel} /> },
  ];

  if (fundName) {
    rows.push({
      key: 'fund',
      node: <DetailRow label="Fund" value={fundName} />,
    });
  }
  if (nextPaymentDate) {
    rows.push({
      key: 'next-payment',
      node: <DetailRow label="Next payment" value={nextPaymentDate} />,
    });
  }
  if (unitAllocationDate) {
    rows.push({
      key: 'unit-allocation',
      node: (
        <DetailRow label="Unit allocation date" value={unitAllocationDate} />
      ),
    });
  }
  if (bankLabel) {
    rows.push({
      key: 'bank',
      node: <DetailRow label="Paid from" value={bankLabel} />,
    });
  }
  if (goalLabel) {
    rows.push({
      key: 'goal',
      node: (
        <DetailRow label="Goal">
          <View className="min-w-0 flex-1 items-end">
            <View className="max-w-full rounded-pill border border-border-input bg-bg-input-field px-3 py-1">
              <Text
                className="shrink text-right font-mulish-medium text-mobile-secondary-text leading-[150%] text-text-primary"
                numberOfLines={2}
              >
                {goalLabel}
              </Text>
            </View>
          </View>
        </DetailRow>
      ),
    });
  }

  return (
    <CollapsibleCard icon={FileText} title={title}>
      <View className="w-full">
        {rows.map((row, index) => (
          <View key={row.key} className="w-full">
            {index === 0 ? null : (
              <View className="h-px w-full bg-border-subtle" />
            )}
            {row.node}
          </View>
        ))}
      </View>
    </CollapsibleCard>
  );
}
