import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { SIP_SETUP_STEPS, type SipStageModel } from '@/lib/wealth/sip-stage';
import { formatSipAmount } from '@/lib/wealth/sip-summary';

export interface SipOrderCardProps {
  /** Per-instalment amount, e.g. ₹20. */
  amount: number;
  /** `daily` / `monthly`, as the backend words it. */
  frequency: string;
  /** Null until the first instalment has actually been debited. */
  currentValue: number | null;
  /**
   * Everything this order has debited — its own instalments summed, allotted and
   * awaiting allotment alike. Null until the first one is debited.
   */
  accumulatedValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  nextPayment: string;
  /** What this order is still waiting on. Null once it is live. */
  setupStage: SipStageModel | null;
  /** True while this order's own mandate status is still being read. */
  checkingMandate?: boolean;
  onContinueSetup?: () => void;
}

function StatColumn({
  label,
  value,
  align = 'start',
}: {
  label: string;
  value: string;
  align?: 'start' | 'center' | 'end';
}) {
  return (
    <View
      className={cn(
        'flex-1',
        align === 'center'
          ? 'items-center'
          : align === 'end'
            ? 'items-end'
            : 'items-start',
      )}
    >
      <Text className="font-mulish-bold text-mobile-chip-text uppercase leading-[120%] text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        {value}
      </Text>
    </View>
  );
}

/**
 * One investment order — this SIP, not the fund it buys.
 *
 * The two were previously a single card, which read as though the fund's asset
 * split and the user's own instalments were one and the same thing. A SIP has
 * its own money, its own cadence and, until it is live, its own next step; the
 * fund's facts belong to the card above it.
 */
export function SipOrderCard({
  amount,
  frequency,
  currentValue,
  accumulatedValue,
  gainAmount,
  gainPercentage,
  nextPayment,
  setupStage,
  checkingMandate = false,
  onContinueSetup,
}: SipOrderCardProps) {
  const isDaily = frequency.toLowerCase() === 'daily';
  const cadenceWord = isDaily ? 'day' : 'month';
  const gainUp = (gainAmount ?? 0) >= 0;

  return (
    <View className="w-full overflow-hidden rounded-2xl bg-bg-card">
      <View className="z-[2] w-full gap-4 overflow-hidden rounded-2xl border-2 border-text-highlighted-text bg-bg-card py-4">
        <View className="w-full flex-row items-start justify-between px-space-16">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            Your SIP
          </Text>
          <View className="rounded-pill bg-brand-accent/10 px-space-8 py-1">
            <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-link">
              {frequency.toUpperCase()}
            </Text>
          </View>
        </View>

        {/*
          A SIP still in setup has no value to report; what it has is a next
          step. Showing both would give a pending order the appearance of an
          investment that is already working.
        */}
        {setupStage ? (
          <View className="w-full gap-space-12 px-space-16">
            <View className="flex-row items-center justify-between">
              <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
                Step <Text className="font-mulish-bold">{setupStage.step}</Text>{' '}
                of <Text className="font-mulish-bold">{SIP_SETUP_STEPS}</Text>
              </Text>
              {checkingMandate ? (
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  Checking mandate…
                </Text>
              ) : null}
            </View>
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {setupStage.label}
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{setupStage.subtext}</Numerals>
            </Text>
            {setupStage.ctaLabel && setupStage.route && onContinueSetup ? (
              <Button size="lg" widthStyle="fill" onPress={onContinueSetup}>
                {setupStage.ctaLabel}
              </Button>
            ) : null}
          </View>
        ) : (
          <View className="w-full gap-0.5 px-space-16">
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              CURRENT FUND VALUE
            </Text>
            {currentValue == null ? (
              <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
                Awaiting first instalment
              </Text>
            ) : (
              <View className="flex-row items-baseline gap-1">
                <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
                  {formatSipAmount(currentValue)}
                </Text>
                {gainAmount != null && gainPercentage != null ? (
                  <View className="flex-row items-center gap-1">
                    <Text
                      className={cn(
                        'font-mulish-bold text-mobile-secondary-text leading-[150%]',
                        gainUp
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gainUp ? '+' : '-'}
                      {formatSipAmount(Math.abs(gainAmount))}
                    </Text>
                    <NativeWindLucideIcon
                      className={
                        gainUp ? 'text-semantic-success' : 'text-semantic-error'
                      }
                      icon={gainUp ? TrendingUp : TrendingDown}
                      size={12}
                    />
                    <Text
                      className={cn(
                        'font-mulish text-mobile-secondary-text leading-[150%]',
                        gainUp
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gainPercentage.toFixed(2)}%
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>
        )}

        <View className="h-px w-full bg-border-subtle" />

        <View className="w-full flex-row items-center justify-between px-space-16">
          <StatColumn
            label="SIP value"
            value={
              accumulatedValue == null ? '—' : formatSipAmount(accumulatedValue)
            }
          />
          <StatColumn
            align="center"
            label={`${frequency} amount`}
            value={formatSipAmount(amount)}
          />
          <StatColumn
            align="end"
            label={setupStage ? 'First payment' : 'Next payment'}
            value={nextPayment}
          />
        </View>
      </View>

      <View className="z-[1] -mt-4 w-full items-center justify-center border border-text-highlighted-text bg-text-highlighted-text px-6 py-2 pt-6">
        <Text className="w-full text-center font-mulish text-mobile-body-text leading-[150%] text-bg-card">
          <Numerals>
            {setupStage
              ? `Will auto-invest ${formatSipAmount(amount)} every ${cadenceWord} once set up`
              : `Auto-investing ${formatSipAmount(amount)} every ${cadenceWord}`}
          </Numerals>
        </Text>
      </View>
    </View>
  );
}
