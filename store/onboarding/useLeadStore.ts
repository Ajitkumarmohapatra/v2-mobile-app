import { LeadResponse } from '@/api/types/lead.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface LeadState {
  currentLead: LeadResponse | null;
  setLead: (lead: LeadResponse) => void;
  clearLead: () => void;
}

export const useLeadStore = create<LeadState>()(
  persist(
    (set) => ({
      currentLead: null,
      setLead: (lead) => set({ currentLead: lead }),
      clearLead: () => set({ currentLead: null }),
    }),
    {
      name: 'lead-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ currentLead: state.currentLead }),
    },
  ),
);
