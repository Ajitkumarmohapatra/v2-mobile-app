import type { WealthFrequency } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthInvestmentOrderDraft {
  investmentOrderId: string | null;
  fundId: string | null;
  isin: string | null;
  amount: number;
  frequency: WealthFrequency | null;
  startDate: string;
  endDate: string | null;
  bankId: string | null;
  systematic: boolean;
}

export type WealthInvestmentOrderDraftData = WealthInvestmentOrderDraft | null;

function coerceWealthFrequency(
  value: string | WealthFrequency | null | undefined,
): WealthFrequency | null {
  if (value === 'daily' || value === 'monthly') return value;
  if (typeof value === 'string') {
    if (value === '') return null;
    const l = value.toLowerCase();
    if (l === 'daily') return 'daily';
    if (l === 'monthly') return 'monthly';
  }
  return null;
}

function normalizeDraft(
  draft: WealthInvestmentOrderDraft,
): WealthInvestmentOrderDraft {
  const isSip = draft.systematic !== false;
  return {
    ...draft,
    investmentOrderId:
      draft.investmentOrderId === '' ? null : draft.investmentOrderId,
    systematic: isSip,
    frequency: isSip ? coerceWealthFrequency(draft.frequency) : null,
    startDate: isSip ? draft.startDate : '',
    endDate: isSip ? draft.endDate : null,
  };
}

const createEmptyDraft = (): WealthInvestmentOrderDraft => ({
  investmentOrderId: null,
  fundId: null,
  isin: null,
  amount: 0,
  frequency: null,
  startDate: '',
  endDate: null,
  bankId: null,
  systematic: true,
});

interface InvestmentOrderFlowState {
  draft: WealthInvestmentOrderDraftData;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;

  setDraft: (draft: WealthInvestmentOrderDraftData) => void;
  patchDraft: (patch: Partial<WealthInvestmentOrderDraft>) => void;
  replaceDraft: (draft: WealthInvestmentOrderDraft) => void;
  clearInvestmentOrderFlow: () => void;
}

export const useInvestmentOrderFlowStore = create<InvestmentOrderFlowState>()(
  persist(
    (set) => ({
      draft: null,
      _hasHydrated: false,
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setDraft: (draft) =>
        set({ draft: draft == null ? null : normalizeDraft(draft) }),
      patchDraft: (patch) =>
        set((state) => {
          const base = state.draft ?? createEmptyDraft();
          return { draft: normalizeDraft({ ...base, ...patch }) };
        }),
      replaceDraft: (draft) => set({ draft: normalizeDraft(draft) }),
      clearInvestmentOrderFlow: () => set({ draft: null }),
    }),
    {
      name: 'wealth-investment-order-flow-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ draft: state.draft }),
      merge: (persisted, current) => {
        const p = persisted as Partial<InvestmentOrderFlowState> | undefined;
        if (!p) return current;
        const merged = { ...current, ...p };
        if (p.draft == null) return merged;
        const d = p.draft as WealthInvestmentOrderDraft & {
          investmentOrderId?: string | null;
          frequency?: string | WealthFrequency | null;
        };
        return {
          ...merged,
          draft: normalizeDraft({
            ...createEmptyDraft(),
            ...d,
            investmentOrderId:
              d.investmentOrderId === '' || d.investmentOrderId == null
                ? null
                : d.investmentOrderId,
            frequency: coerceWealthFrequency(d.frequency ?? null),
          }),
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
