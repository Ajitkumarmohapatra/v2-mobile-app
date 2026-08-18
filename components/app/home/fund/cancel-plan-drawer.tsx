import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { PageHeading } from '@/components/ui-v2/page';
import { formatSipFrequency } from '@/lib/wealth/sip-summary';
import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

function Divider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        <Numerals>{label}</Numerals>
      </Text>
      {children}
    </View>
  );
}

export interface CancelPlanDrawerProps {
  visible: boolean;
  onClose: () => void;
  /**
   * The sheet has finished closing and its `Modal` has left the tree — see
   * `Drawer.onClosed`. Both buttons below navigate, and neither may do it from
   * its own handler: the sheet is still presented at that point.
   */
  onClosed?: () => void;
  onGoHome: () => void;
  onContinueCancel: () => void;
  /** This order's per-instalment amount, formatted. */
  amount: string;
  /** `daily` / `monthly`, as the backend words it. Drives every cadence word. */
  frequency: string;
  /** Free-text goal saved with the order. Row is dropped when it has none. */
  goal?: string | null;
  /** What this order's units are worth. Null before the first debit lands. */
  unitsValue?: string | null;
  /**
   * Backend's next payment date, formatted. Null when core-server published
   * none — the sentence below then drops the date instead of naming one this
   * drawer invented, which is what a hardcoded `2 Jun 2026` default did to
   * every plan whose date could not be read.
   */
  nextDate?: string | null;
}

/**
 * Cancel-plan confirmation drawer (`5723:21542`). Backdrop is non-dismissible.
 *
 * Every figure is the caller's — this drawer has no defaults. It used to carry
 * a full mock set (`₹150`, a `Car` goal, `₹452` of units), and because the SIP
 * details screen passed neither the goal nor the units, the last thing a user
 * saw before cancelling their plan described somebody else's.
 */
export function CancelPlanDrawer({
  visible,
  onClose,
  onClosed,
  onGoHome,
  onContinueCancel,
  amount,
  frequency,
  goal,
  unitsValue,
  nextDate,
}: CancelPlanDrawerProps) {
  const cadence = frequency.toLowerCase() === 'monthly' ? 'monthly' : 'daily';

  return (
    <Drawer
      backdropClassName="bg-black/40"
      blurIntensity={18}
      className="rounded-t-3xl bg-bg-card"
      closeOnBackdropPress={false}
      contentClassName="px-4 pb-12 pt-8"
      maxHeight="fit"
      open={visible}
      padding="custom"
      radius="custom"
      safeArea={false}
      showHandle={false}
      swipeToClose={false}
      variant="custom"
      onClose={onClose}
      onClosed={onClosed}
    >
      <Pressable
        accessibilityLabel="Close"
        accessibilityRole="button"
        className="absolute right-4 top-4 z-10 rounded-full bg-bg-icon-bg p-1"
        hitSlop={8}
        onPress={onClose}
      >
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={X}
          size={22}
        />
      </Pressable>

      <View className="mt-2 w-full gap-4">
        <PageHeading
          className="text-center"
          leadingText="Cancel this"
          highlightedText="plan?"
          highlightedTextClassName="text-semantic-error"
        />
        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Your {cadence} <Text className="font-mulish">{amount}</Text>{' '}
          auto-payment stops permanently. Units you already own stay safe.
        </Text>

        <View className="w-full gap-2">
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
            What gets cancelled
          </Text>
          <View className="w-full gap-3 rounded-[16px] bg-bg-surface-alt p-4">
            <Row label={`${formatSipFrequency(frequency)} amount`}>
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                {amount}
              </Text>
            </Row>
            {/* Stored free text, already carrying its own emoji — rendered as
                the SIP card renders it. The row is dropped for an order with no
                goal rather than naming one it never had. */}
            {goal ? (
              <>
                <Divider />
                <Row label="Investment goal">
                  <View className="max-w-[55%] shrink-0 rounded-pill border border-border-input bg-bg-card px-3 py-1">
                    <Text
                      className="text-mobile-secondary-text leading-[150%] text-text-primary"
                      numberOfLines={1}
                    >
                      {goal}
                    </Text>
                  </View>
                </Row>
              </>
            ) : null}
            <Divider />
            <Row
              label={
                unitsValue ? `Units you own (${unitsValue})` : 'Units you own'
              }
            >
              <View className="rounded-pill bg-semantic-succ-bg px-2 py-0.5">
                <Text className="text-mobile-tertiary-text leading-[150%] text-semantic-success">
                  Safe &amp; intact
                </Text>
              </View>
            </Row>
          </View>
        </View>

        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {nextDate ? (
            <>
              One final payment will still be deducted on{' '}
              <Text className="font-mulish">{nextDate}</Text>
            </>
          ) : (
            'One final payment will still be deducted before your plan stops.'
          )}
        </Text>
        <Button
          className="border border-semantic-error bg-semantic-warn-bg"
          size="lg"
          textClassName="text-semantic-error"
          variant="custom"
          widthStyle="fill"
          onPress={onContinueCancel}
        >
          Continue to cancel
        </Button>
        <Button size="lg" widthStyle="fill" onPress={onGoHome}>
          Go to home
        </Button>
      </View>
    </Drawer>
  );
}
