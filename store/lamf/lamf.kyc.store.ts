import type { KycTypeEnum } from '@/api/types/lamf/kyc.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface KycState {
  activeKycType: KycTypeEnum | null;
  currentRedirectUrl: string | null;
  capturedImage: string | null;

  setActiveKycType: (type: KycTypeEnum | null) => void;
  setRedirectUrl: (url: string | null) => void;
  setCapturedImage: (imageBase64: string | null) => void;
  resetKycJourney: () => void;
}

export const useKycStore = create<KycState>()(
  persist(
    (set) => ({
      activeKycType: null,
      currentRedirectUrl: null,
      capturedImage: null,

      setActiveKycType: (type) => set({ activeKycType: type }),
      setRedirectUrl: (url) => set({ currentRedirectUrl: url }),
      setCapturedImage: (imageBase64) => set({ capturedImage: imageBase64 }),
      resetKycJourney: () =>
        set({
          activeKycType: null,
          currentRedirectUrl: null,
          capturedImage: null,
        }),
    }),
    {
      name: 'lamf-kyc-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      // capturedImage excluded: potentially large base64 string
      partialize: (state) => ({
        activeKycType: state.activeKycType,
        currentRedirectUrl: state.currentRedirectUrl,
      }),
    },
  ),
);
