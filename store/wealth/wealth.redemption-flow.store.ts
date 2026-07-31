import type { ChannelEnum } from '@/api/types/auth.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthRedemptionFlowSnapshot {
  investmentOrderId: string | null;
  fundId: string | null;
  amount: number | null;
  requestId: string | null;
  /**
   * The exact fund and amount `requestId` was issued for.
   *
   * A redemption request is bound to a fund and an amount server-side, so a
   * request reused after the user edited either would collect consent for one
   * figure and redeem another. These let the confirm screen tell "the same
   * withdrawal, resumed" from "a different withdrawal" — the first reuses its
   * OTP, the second must trigger a new one.
   */
  requestFundId: string | null;
  requestAmount: number | null;
  identifier: string | null;
  channel: ChannelEnum | null;
}

const createEmptyRedemptionFlow = (): WealthRedemptionFlowSnapshot => ({
  investmentOrderId: null,
  fundId: null,
  amount: null,
  requestId: null,
  requestFundId: null,
  requestAmount: null,
  identifier: null,
  channel: null,
});

/** True when `requestId` was issued for exactly this fund and amount. */
export function isRedemptionRequestCurrent(
  draft: WealthRedemptionFlowSnapshot,
  fundId: string,
  amount: number,
): boolean {
  return Boolean(
    draft.requestId?.trim() &&
    draft.requestFundId === fundId &&
    draft.requestAmount === amount,
  );
}

interface WealthRedemptionFlowState {
  draft: WealthRedemptionFlowSnapshot;

  setRedemptionDraft: (patch: Partial<WealthRedemptionFlowSnapshot>) => void;
  resetRedemptionFlow: () => void;
}

export const useWealthRedemptionFlowStore = create<WealthRedemptionFlowState>()(
  persist(
    (set) => ({
      draft: createEmptyRedemptionFlow(),

      setRedemptionDraft: (patch) =>
        set((state) => ({
          draft: { ...state.draft, ...patch },
        })),
      resetRedemptionFlow: () => set({ draft: createEmptyRedemptionFlow() }),
    }),
    {
      name: 'wealth-redemption-flow-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ draft: state.draft }),
    },
  ),
);
