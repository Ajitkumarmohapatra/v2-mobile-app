import type { ChannelEnum } from '@/api/types/auth.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthRedemptionFlowSnapshot {
  investmentOrderId: string | null;
  fundId: string | null;
  amount: number | null;
  requestId: string | null;
  identifier: string | null;
  channel: ChannelEnum | null;
}

const createEmptyRedemptionFlow = (): WealthRedemptionFlowSnapshot => ({
  investmentOrderId: null,
  fundId: null,
  amount: null,
  requestId: null,
  identifier: null,
  channel: null,
});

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
