import type { WithdrawalPreview } from '@/api/types/wealth';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { SectionCard } from '@/components/app/wealth/withdraw/section-card';
import { Badge } from '@/components/ui-v2/badge';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { formatWithdrawalDate } from '@/lib/wealth/transaction-display';
import { Text, View } from 'react-native';

function formatPayoutDate(date: string): string {
  return formatWithdrawalDate(date) ?? date;
}

function payoutBankLabel(preview: WithdrawalPreview): string {
  const bankName = preview.payoutBank?.bankName;
  const accountLast4 = preview.payoutBank?.accountLast4;
  return [bankName, accountLast4 ? `••${accountLast4}` : null]
    .filter(Boolean)
    .join(' ');
}

export function WithdrawalPayoutCard({
  preview,
}: {
  preview: WithdrawalPreview;
}) {
  const bankLabel = payoutBankLabel(preview);
  const bankLogo = getBankLogoSource(null, preview.payoutBank?.bankName);
  const tradeDateCopy = preview.tradesToday
    ? 'Sent to the fund house as soon as you confirm'
    : `Goes to the fund house on ${formatPayoutDate(preview.tradeDate)}`;

  return (
    <SectionCard cornerRadius="large-card" className="gap-4">
      <View className="gap-1">
        <Text className="font-mulish-bold text-mobile-body-text text-text-secondary">
          Fund house usually pays out by
        </Text>
        <Text className="font-mulish-bold text-mobile-heading-1 text-text-primary">
          {formatPayoutDate(preview.usuallyPaidOutBy)}
        </Text>
      </View>
      <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
        {tradeDateCopy}
      </Text>
      <View className="border-t border-border-subtle" />
      <View className="flex-row items-center gap-2">
        <BankLogoBadge logo={bankLogo} size={24} />
        <View className="w-full min-w-0 flex-1 gap-1">
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            Credited to
          </Text>
          <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
            {bankLabel || 'Your registered payout bank'}
          </Text>
        </View>
        {preview.payoutBank?.isVerified ? (
          <Badge
            variant="outline"
            size="sm"
            className="border-brand-secondary/20"
            textClassName="text-brand-secondary"
          >
            Verified
          </Badge>
        ) : null}
        {bankLabel ? null : (
          <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
            Bank details are not available for these holdings.
          </Text>
        )}
      </View>
    </SectionCard>
  );
}
