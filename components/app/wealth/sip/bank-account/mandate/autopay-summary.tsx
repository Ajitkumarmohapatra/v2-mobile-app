import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { formatSipAmount, formatSipFrequency } from '@/lib/wealth/sip-summary';
import { Text, View } from 'react-native';
import { BankNote } from '../bank-progress';

export function autopayContribution(
  order?: Pick<InvestmentOrderDetailsResponse, 'amount' | 'frequency'>,
): string | undefined {
  if (
    !order ||
    !Number.isFinite(order.amount) ||
    order.amount <= 0 ||
    !order.frequency
  )
    return undefined;
  const amount = formatSipAmount(order.amount);
  const frequency = order.frequency.toLowerCase();
  if (frequency === 'daily') return `${amount}/day`;
  if (frequency === 'monthly') return `${amount}/month`;
  return `${amount} ${formatSipFrequency(frequency)}`;
}

/**
 * Splits a contribution string (`₹100/month`, `₹1,000 Quarterly`) into the
 * amount and the period that trails it, so the period can render at body size
 * beside the display-sized amount instead of forcing the line to wrap.
 */
function contributionParts(contribution: string): [string, string] {
  const match = /^(\S*?\d[\d,.]*)(.*)$/.exec(contribution);
  if (!match) return [contribution, ''];
  return [match[1], match[2]];
}

export function AutoPaySummary({ contribution }: { contribution?: string }) {
  const [amount, period] = contributionParts(contribution ?? '—');
  return (
    <View className="w-full gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
      <View className="flex-row gap-4">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-heading-1 text-brand-secondary">
            ₹1
          </Text>
          <Text className="font-mulish text-mobile-secondary-text text-text-primary">
            To setup UPI AutoPay
          </Text>
          <Text className="font-mulish text-mobile-tertiary-text text-text-tertiary">
            ₹1 refunded back in 48 hrs
          </Text>
        </View>
        <View className="w-px bg-border-subtle" />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-heading-1 text-text-primary">
            {amount}
            <Text className="font-mulish text-mobile-body-text text-text-primary">
              {period}
            </Text>
          </Text>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-mulish text-mobile-secondary-text text-text-primary">
              AutoPay SIP amount
            </Text>
            <Text className="font-mulish text-mobile-tertiary-text text-text-tertiary">
              Starts after SIP confirmation
            </Text>
          </View>
        </View>
      </View>
      <View className="h-px bg-border-subtle" />
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          AutoPay Partner
        </Text>
        <Text className="shrink font-mulish-bold text-mobile-secondary-text text-text-primary">
          Cybrilla Technologies
        </Text>
      </View>
      <View className="h-px bg-border-subtle" />
      <BankNote>
        This ₹1 is only for UPI AutoPay setup, not your SIP amount.
      </BankNote>
    </View>
  );
}
