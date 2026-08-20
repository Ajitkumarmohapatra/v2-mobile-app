import { TransactionTone } from '@/api/types/wealth';
import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';
import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { toneChipClass, toneTextClass } from '@/lib/wealth/transaction-display';
import { Hourglass } from 'lucide-react-native';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = require('@/assets/images/wealth/investment-success-badge.png');

const BADGE_SIZE = 128;

/**
 * The scalloped verdict badge.
 *
 * Success and failure have drawn marks; every other tone — a payment still
 * clearing, a withdrawal still processing — gets the waiting badge, tinted to
 * whatever tone core-server assigned rather than to a state guessed here.
 */
function StatusBadge({ tone }: { tone: TransactionTone | null }) {
  if (tone === TransactionTone.SUCCESS) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={SUCCESS_BADGE}
        style={{ height: BADGE_SIZE, width: BADGE_SIZE }}
      />
    );
  }

  if (tone === TransactionTone.ERROR) {
    return <InvestmentFailedBadge height={BADGE_SIZE} width={BADGE_SIZE} />;
  }

  // No drawn badge exists for the in-flight statuses, so they get a disc in the
  // same tinted surface the status chips use — the tone reads the same on both.
  return (
    <View
      className={cn(
        'items-center justify-center rounded-full border',
        toneChipClass(tone),
      )}
      style={{ height: BADGE_SIZE, width: BADGE_SIZE }}
    >
      <NativeWindLucideIcon
        className={toneTextClass(tone)}
        icon={Hourglass}
        size={44}
        strokeWidth={1.6}
      />
    </View>
  );
}

export interface TransactionStatusHeroProps {
  /** Backend `statusLabel`, e.g. `Invested`, `Processing`, `Failed`. */
  statusLabel: string;
  /** Resolved tone — the only input to this block's colour. */
  tone: TransactionTone | null;
  /** Formatted rupee amount. */
  amount: string;
  /**
   * Backend `headline` — the one-line verdict, e.g. `Expected by 21 Aug 2026`.
   * Dropped when it only repeats `statusLabel`.
   */
  headline?: string | null;
}

/** Detail-screen hero: badge, verdict, amount (`Transaction details`). */
export function TransactionStatusHero({
  statusLabel,
  tone,
  amount,
  headline,
}: TransactionStatusHeroProps) {
  const subline =
    headline && headline.trim() && headline.trim() !== statusLabel.trim()
      ? headline.trim()
      : null;

  return (
    <View className="w-full items-center gap-3">
      <StatusBadge tone={tone} />

      <View className="w-full items-center gap-1">
        <Text
          className={cn(
            'text-center font-mulish-bold text-mobile-heading-2 leading-[130%]',
            toneTextClass(tone),
          )}
        >
          {statusLabel}
        </Text>
        <Text className="text-center font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
          {amount}
        </Text>
        {subline ? (
          <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            <Numerals>{subline}</Numerals>
          </Text>
        ) : null}
      </View>
    </View>
  );
}
