import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface WelcomeStoryState {
  presentingUserId: string | null;
  shownUserIds: string[];
  isPresentingWelcomeStory: (userId: string) => boolean;
  beginWelcomeStory: (userId: string) => boolean;
  finishWelcomeStory: (userId: string) => void;
  cancelWelcomeStory: () => void;
}

export const useWelcomeStoryStore = create<WelcomeStoryState>()(
  persist(
    (set, get) => ({
      presentingUserId: null,
      shownUserIds: [],
      isPresentingWelcomeStory: (userId) =>
        get().presentingUserId === userId.trim(),
      beginWelcomeStory: (userId) => {
        const normalizedUserId = userId.trim();
        if (
          !normalizedUserId ||
          get().shownUserIds.includes(normalizedUserId)
        ) {
          return false;
        }
        set((state) => ({
          presentingUserId: normalizedUserId,
          shownUserIds: [...state.shownUserIds, normalizedUserId],
        }));
        return true;
      },
      finishWelcomeStory: (userId) => {
        if (get().presentingUserId !== userId.trim()) return;
        set({ presentingUserId: null });
      },
      cancelWelcomeStory: () => set({ presentingUserId: null }),
    }),
    {
      name: 'welcome-story-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ shownUserIds: state.shownUserIds }),
    },
  ),
);
