import type { TransactionFilterDto } from '@/api/types/lamf/transaction.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface TransactionState {
  filters: TransactionFilterDto;
  activePaymentLink: string | null;
  selectedTransactionId: string | null;

  setFilters: (filters: Partial<TransactionFilterDto>) => void;
  resetFilters: () => void;
  setActivePaymentLink: (link: string | null) => void;
  setSelectedTransactionId: (id: string | null) => void;
}

export const useTransactionStore = create<TransactionState>()(
  persist(
    (set) => ({
      filters: {},
      activePaymentLink: null,
      selectedTransactionId: null,

      setFilters: (newFilters) =>
        set((state) => ({ filters: { ...state.filters, ...newFilters } })),
      resetFilters: () => set({ filters: {} }),
      setActivePaymentLink: (link) => set({ activePaymentLink: link }),
      setSelectedTransactionId: (id) => set({ selectedTransactionId: id }),
    }),
    {
      name: 'lamf-transaction-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      // activePaymentLink and selectedTransactionId are transient session state
      partialize: (state) => ({ filters: state.filters }),
    },
  ),
);
