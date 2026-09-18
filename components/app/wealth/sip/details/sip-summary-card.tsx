import { AllSetBody, AllSetContent } from '@/components/app/home/all-set-card';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import { parseIsoDate, toIsoDate } from '@/lib/utils/iso-date';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { ExternalLink } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

export interface SipSummaryCardProps {
  fundName: string;
  alias?: string;
  assetClasses?: string[];
  /** The cadence chip, e.g. `DAILY` / `ONE-TIME`. */
  cadenceLabel: string;
  currentValue: number | null;
  investedValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  /** The "still getting invested" strip, when there is money in transit. */
  transit?: ReactNode;
  isSip: boolean;
  /** Replaces the value figures while the order has none yet. */
  awaitingValueLabel: string;
  /** `YYYY-MM-DD` the paid-but-unallotted money is expected to land. */
  pendingExpectedDate: string | null;
  /** First column of the stats row: `Started` / `Invested on`. */
  startedStatLabel: string;
  /** Last column: `Instalment` / `One-time amount`. */
  amountStatLabel: string;
  /** `YYYY-MM-DD` the order's first debit ran on. */
  startDate: string | null;
  /** `YYYY-MM-DD` of the next scheduled debit. */
  nextDebitDate: string | null;
  amount: number;
  onOpenFund?: () => void;
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sept',
  'Oct',
  'Nov',
  'Dec',
];

function paise(value: number | null): string {
  return `₹${Math.max(0, value ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function dayMonth(iso: string | null): string {
  const date = iso ? parseIsoDate(iso.slice(0, 10)) : null;
  if (!date) return '—';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** `Today` / `Tomorrow` against the device date, else `20 Sept`. */
function debitDay(iso: string | null): string {
  const date = iso ? parseIsoDate(iso.slice(0, 10)) : null;
  if (!date) return '—';
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const key = toIsoDate(date);
  if (key === toIsoDate(today)) return 'Today';
  if (key === toIsoDate(tomorrow)) return 'Tomorrow';
  return dayMonth(key);
}

function Stat({
  label,
  value,
  divider,
}: {
  label: string;
  value: string;
  divider?: boolean;
}) {
  return (
    <View
      className={cn(
        'flex-1 gap-0.5',
        divider && 'border-l border-border-subtle pl-3',
      )}
    >
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text
        className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

export function SipSummaryCard({
  fundName,
  alias,
  assetClasses,
  cadenceLabel,
  currentValue,
  investedValue,
  gainAmount,
  gainPercentage,
  transit,
  isSip,
  awaitingValueLabel,
  pendingExpectedDate,
  startedStatLabel,
  amountStatLabel,
  startDate,
  nextDebitDate,
  amount,
  onOpenFund,
}: SipSummaryCardProps) {
  const gain = gainAmount ?? 0;
  const gainUp = gain >= 0;

  return (
    <Card
      bg="card"
      border
      borderClassName="border-[0.5px] border-border-subtle"
      className="rounded-xl"
      contentClassName="gap-4 p-4"
    >
      <View className="w-full flex-row items-start gap-2">
        <View className="rounded-full border border-text-highlighted-text p-1">
          <FundLogo fundName={fundName} size="lg" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Pressable
            accessibilityHint={
              onOpenFund ? "Opens this fund's details" : undefined
            }
            accessibilityRole={onOpenFund ? 'button' : 'text'}
            className="min-w-0 flex-row items-center gap-2"
            disabled={!onOpenFund}
            onPress={onOpenFund}
          >
            <Text
              className="min-w-0 shrink font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
              numberOfLines={1}
            >
              {alias || fundName}
            </Text>
            {onOpenFund ? (
              <NativeWindLucideIcon
                className="text-text-secondary"
                icon={ExternalLink}
                size={14}
              />
            ) : null}
          </Pressable>
          {assetClasses?.length ? (
            <Text
              className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
              numberOfLines={1}
            >
              {assetClasses.join(' | ')}
            </Text>
          ) : null}
        </View>
        <Chip
          accessibilityRole="text"
          className="shrink-0 border border-border-strong bg-brand-accent/10 px-2 py-1"
          textClassName="text-center font-mulish-bold text-mobile-eyebrow-text uppercase leading-[120%] text-text-link"
        >
          {cadenceLabel}
        </Chip>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      {currentValue == null && isSip && nextDebitDate ? (
        <View className="w-full items-center gap-4 py-2">
          <AllSetContent nextDebit={nextDebitDate} />
        </View>
      ) : currentValue == null && !isSip && pendingExpectedDate ? (
        <View className="w-full items-center gap-4 py-2">
          <AllSetBody title="Getting invested">
            Nothing to do. Your money reaches the fund by{' '}
            <Text className="font-mulish-bold">
              {dayMonth(pendingExpectedDate)}
            </Text>
            .
          </AllSetBody>
        </View>
      ) : (
        <>
          <View className="gap-1">
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              Total value
            </Text>
            {currentValue == null ? (
              <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
                {awaitingValueLabel}
              </Text>
            ) : (
              <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
                {paise(currentValue)}
              </Text>
            )}
          </View>

          <View className="w-full flex-row">
            <Stat
              label="Invested"
              value={investedValue == null ? '—' : paise(investedValue)}
            />
            <View className="flex-1 gap-0.5">
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                Total returns
              </Text>
              {gainAmount == null ? (
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                  —
                </Text>
              ) : (
                <View className="flex-row items-baseline gap-1">
                  <Text
                    className={cn(
                      'font-mulish-bold text-mobile-body-text leading-[150%]',
                      gainUp ? 'text-semantic-success' : 'text-semantic-error',
                    )}
                  >
                    {gainUp ? '+' : '-'}
                    {paise(Math.abs(gain))}
                  </Text>
                  <Text
                    className={cn(
                      'font-mulish text-mobile-secondary-text leading-[150%]',
                      gainUp ? 'text-semantic-success' : 'text-semantic-error',
                    )}
                  >
                    {gainUp ? '' : '-'}
                    {Math.abs(gainPercentage ?? 0).toFixed(2)}%
                  </Text>
                </View>
              )}
            </View>
          </View>
        </>
      )}

      {transit}

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full flex-row">
        <Stat label={startedStatLabel} value={dayMonth(startDate)} />
        {isSip ? (
          <Stat divider label="Next debit" value={debitDay(nextDebitDate)} />
        ) : null}
        <Stat divider label={amountStatLabel} value={formatSipAmount(amount)} />
      </View>
    </Card>
  );
}
