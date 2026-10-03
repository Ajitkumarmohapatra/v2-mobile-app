import type { RecentWithdrawal } from '@/api/types/wealth';
import { GrowStrip } from '@/components/app/home/grow-strip';
import {
  withdrawalStripCopy,
  type WithdrawalStripCopy,
} from '@/lib/wealth/withdrawal';

function SettledWithdrawalStrip({
  withdrawal,
  onPress,
}: {
  withdrawal: RecentWithdrawal;
  onPress: (withdrawalId: string) => void;
}) {
  const stripCopy = withdrawalStripCopy(withdrawal);
  return (
    <GrowStrip
      title={stripCopy.title}
      subtitle={stripCopy.subtitle}
      tone={stripCopy.tone}
      onPress={() => onPress(withdrawal.id)}
    />
  );
}

export function WithdrawalStrips({
  pendingStripCopy,
  isOpeningPendingWithdrawal,
  settledWithdrawals,
  onPendingPress,
  onSettledPress,
}: {
  pendingStripCopy: WithdrawalStripCopy | null;
  isOpeningPendingWithdrawal: boolean;
  settledWithdrawals: readonly RecentWithdrawal[];
  onPendingPress: () => void;
  onSettledPress: (withdrawalId: string) => void;
}) {
  return (
    <>
      {pendingStripCopy ? (
        <GrowStrip
          title={pendingStripCopy.title}
          subtitle={
            isOpeningPendingWithdrawal
              ? 'Loading withdrawal orders…'
              : pendingStripCopy.subtitle
          }
          tone={pendingStripCopy.tone}
          onPress={isOpeningPendingWithdrawal ? undefined : onPendingPress}
        />
      ) : null}
      {settledWithdrawals.map((withdrawal) => (
        <SettledWithdrawalStrip
          key={withdrawal.id}
          withdrawal={withdrawal}
          onPress={onSettledPress}
        />
      ))}
    </>
  );
}
