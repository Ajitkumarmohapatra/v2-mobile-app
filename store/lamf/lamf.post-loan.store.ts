import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ActiveReportView = 'NONE' | 'SOA' | 'HOLDING_STATEMENT';

interface PostLoanState {
  activeReportView: ActiveReportView;
  currentReportBase64: string | null;

  setActiveReportView: (view: ActiveReportView) => void;
  setCurrentReportBase64: (base64: string | null) => void;
  closeReportViewer: () => void;
}

export const usePostLoanStore = create<PostLoanState>()(
  persist(
    (set) => ({
      activeReportView: 'NONE',
      currentReportBase64: null,

      setActiveReportView: (view) => set({ activeReportView: view }),
      setCurrentReportBase64: (base64) => set({ currentReportBase64: base64 }),
      closeReportViewer: () =>
        set({ activeReportView: 'NONE', currentReportBase64: null }),
    }),
    {
      name: 'lamf-post-loan-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      // currentReportBase64 excluded: large base64 document content
      partialize: (state) => ({ activeReportView: state.activeReportView }),
    },
  ),
);
