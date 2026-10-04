import type { RecentWithdrawal } from '@/api/types/wealth';
import type { GrowStripSlide } from '@/components/app/home/grow-strip-carousel';
import {
  isPendingWithdrawalPhase,
  pendingWithdrawalsStripCopy,
  withdrawalStripCopy,
  type WithdrawalStripCopy,
} from '@/lib/wealth/withdrawal';
import { useState } from 'react';

const PENDING_WITHDRAWALS_SLIDE_ID = 'pending-withdrawals';

export function useHomeWithdrawals(withdrawals: readonly RecentWithdrawal[]) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const pendingWithdrawals = withdrawals.filter((withdrawal) =>
    isPendingWithdrawalPhase(withdrawal.phase),
  );
  const settledWithdrawals = withdrawals.filter(
    (withdrawal) => !isPendingWithdrawalPhase(withdrawal.phase),
  );
  const openDrawer = () => setIsDrawerOpen(true);
  const closeDrawer = () => setIsDrawerOpen(false);

  const toSlide = (
    id: string,
    stripCopy: WithdrawalStripCopy,
  ): GrowStripSlide => ({
    id,
    ...stripCopy,
    tone: 'neutral',
    onPress: openDrawer,
  });
  const pendingStripCopy = pendingWithdrawalsStripCopy(pendingWithdrawals);
  const pendingSlides = pendingStripCopy
    ? [toSlide(PENDING_WITHDRAWALS_SLIDE_ID, pendingStripCopy)]
    : [];
  const settledSlides = settledWithdrawals.map((withdrawal) =>
    toSlide(withdrawal.id, withdrawalStripCopy(withdrawal)),
  );

  return {
    slides: [...pendingSlides, ...settledSlides],
    drawerWithdrawals: [...pendingWithdrawals, ...settledWithdrawals],
    isDrawerOpen,
    closeDrawer,
  };
}
