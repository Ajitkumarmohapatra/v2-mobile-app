import type { LenderEnum } from '@/api/types/lamf/lender.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface LenderState {
  lender: LenderEnum | null;
  loading: boolean;
  error: string | null;

  setLender: (lender: LenderEnum) => void;
  resetLender: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useLenderStore = create<LenderState>()(
  persist(
    (set) => ({
      lender: null,
      loading: false,
      error: null,

      setLender: (lender) => set({ lender, loading: false, error: null }),
      resetLender: () => set({ lender: null, error: null }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error, loading: false }),
    }),
    {
      name: 'lender-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ lender: state.lender }),
    },
  ),
);
