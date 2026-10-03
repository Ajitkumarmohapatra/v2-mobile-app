import type { WithdrawalFolioAmount } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthRedemptionFlowSnapshot {
  sourceKey: string | null;
  amount: number | null;
  folioNumbers: string[] | null;
  withdrawalId: string | null;
  requestId: string | null;
  requestedAt: number | null;
  requestSourceKey: string | null;
  requestAmount: number | null;
  requestFolios: WithdrawalFolioAmount[] | null;
}

interface PlacedWithdrawal {
  withdrawalId: string;
  requestId: string;
  sourceKey: string;
  amount: number;
  folios: WithdrawalFolioAmount[];
}

const RESUMABLE_REQUEST_MS = 10 * 60 * 1000;

const createEmptyRedemptionFlow = (): WealthRedemptionFlowSnapshot => ({
  sourceKey: null,
  amount: null,
  folioNumbers: null,
  withdrawalId: null,
  requestId: null,
  requestedAt: null,
  requestSourceKey: null,
  requestAmount: null,
  requestFolios: null,
});

export function canResumePlacedWithdrawal(
  draft: WealthRedemptionFlowSnapshot,
  sourceKey: string,
  amount: number,
  folioNumbers: readonly string[],
): boolean {
  const hasPlacedRequest = Boolean(
    draft.withdrawalId?.trim() && draft.requestId?.trim(),
  );
  const isRecent =
    draft.requestedAt !== null &&
    Date.now() - draft.requestedAt < RESUMABLE_REQUEST_MS;
  const isSameSelection =
    draft.requestSourceKey === sourceKey &&
    draft.requestAmount === amount &&
    (draft.requestFolios ?? []).every((folio) =>
      folioNumbers.includes(folio.folioNumber),
    );
  return hasPlacedRequest && isRecent && isSameSelection;
}

interface WealthRedemptionFlowState {
  draft: WealthRedemptionFlowSnapshot;

  setRedemptionDraft: (patch: Partial<WealthRedemptionFlowSnapshot>) => void;
  recordPlacedWithdrawal: (placed: PlacedWithdrawal) => void;
  resetRedemptionFlow: () => void;
}

export const useWealthRedemptionFlowStore = create<WealthRedemptionFlowState>()(
  persist(
    (set) => ({
      draft: createEmptyRedemptionFlow(),

      setRedemptionDraft: (patch) =>
        set((state) => {
          const isNewSource =
            patch.sourceKey !== undefined &&
            patch.sourceKey !== state.draft.sourceKey;
          const clearedSelection = isNewSource
            ? { amount: null, folioNumbers: null }
            : {};
          return { draft: { ...state.draft, ...clearedSelection, ...patch } };
        }),
      recordPlacedWithdrawal: (placed) =>
        set((state) => ({
          draft: {
            ...state.draft,
            withdrawalId: placed.withdrawalId,
            requestId: placed.requestId,
            requestSourceKey: placed.sourceKey,
            requestAmount: placed.amount,
            requestFolios: placed.folios,
            requestedAt: Date.now(),
          },
        })),
      resetRedemptionFlow: () => set({ draft: createEmptyRedemptionFlow() }),
    }),
    {
      name: 'wealth-redemption-flow-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      version: 3,
      migrate: () => ({ draft: createEmptyRedemptionFlow() }),
      partialize: (state) => ({ draft: state.draft }),
    },
  ),
);
