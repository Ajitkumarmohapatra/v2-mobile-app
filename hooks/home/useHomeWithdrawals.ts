import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import { getTransactionDetailApi } from '@/api/services/wealth/transaction.service';
import type { RecentWithdrawal } from '@/api/types/wealth';
import { useNavigateOnce, useSubmitGuard } from '@/hooks/shared';
import { homeRoute, transactionDetailsRoute } from '@/lib/routes';
import {
  isPendingWithdrawalPhase,
  pendingWithdrawalsStripCopy,
} from '@/lib/wealth/withdrawal';
import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export function openWithdrawalDetails(withdrawalId: string): void {
  router.push(transactionDetailsRoute(withdrawalId, { returnTo: homeRoute() }));
}

export function useHomeWithdrawals(withdrawals: readonly RecentWithdrawal[]) {
  const queryClient = useQueryClient();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isOpeningPendingWithdrawal, setIsOpeningPendingWithdrawal] =
    useState(false);
  const { isNavigating, navigateOnce } = useNavigateOnce();
  const focusVersionRef = useRef(0);

  useFocusEffect(
    useCallback(
      () => () => {
        focusVersionRef.current += 1;
      },
      [],
    ),
  );

  const pendingWithdrawals = withdrawals.filter((withdrawal) =>
    isPendingWithdrawalPhase(withdrawal.phase),
  );
  const settledWithdrawals = withdrawals.filter(
    (withdrawal) => !isPendingWithdrawalPhase(withdrawal.phase),
  );
  const pendingStripCopy = pendingWithdrawalsStripCopy(pendingWithdrawals);

  const fetchPendingFolioPartCount = async (
    withdrawalId: string,
  ): Promise<number | null> => {
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: WEALTH_QUERY_KEYS.transactionDetail(withdrawalId),
        queryFn: ({ signal }) =>
          getTransactionDetailApi(withdrawalId, { signal }),
      });
      return (detail.parts ?? []).filter((part) =>
        isPendingWithdrawalPhase(part.phase),
      ).length;
    } catch {
      return null;
    }
  };

  const openSinglePendingWithdrawal = async (withdrawalId: string) => {
    const attemptFocusVersion = focusVersionRef.current;
    setIsOpeningPendingWithdrawal(true);
    const pendingFolioPartCount =
      await fetchPendingFolioPartCount(withdrawalId);
    setIsOpeningPendingWithdrawal(false);

    const hasLeftScreen = focusVersionRef.current !== attemptFocusVersion;
    if (hasLeftScreen) return;
    if (pendingFolioPartCount !== null && pendingFolioPartCount > 1) {
      setIsDrawerOpen(true);
      return;
    }
    navigateOnce(() => openWithdrawalDetails(withdrawalId));
  };

  const openPendingWithdrawals = useSubmitGuard(async () => {
    if (isNavigating() || pendingWithdrawals.length === 0) return;
    if (pendingWithdrawals.length > 1) {
      setIsDrawerOpen(true);
      return;
    }
    await openSinglePendingWithdrawal(pendingWithdrawals[0].id);
  });

  const closeDrawer = () => setIsDrawerOpen(false);

  return {
    pendingWithdrawals,
    settledWithdrawals,
    pendingStripCopy,
    isDrawerOpen,
    isOpeningPendingWithdrawal,
    openPendingWithdrawals,
    closeDrawer,
  };
}
