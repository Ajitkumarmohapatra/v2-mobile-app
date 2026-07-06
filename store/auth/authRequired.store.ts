import { create } from 'zustand';

/**
 * Transient UI flag: a 401 from the API clears the session and flips this so a
 * login surface (drawer/modal) can react. Not persisted.
 */
interface AuthRequiredState {
  showAuthDrawer: boolean;
  setShowAuthDrawer: (show: boolean) => void;
}

export const useAuthRequiredStore = create<AuthRequiredState>((set) => ({
  showAuthDrawer: false,
  setShowAuthDrawer: (showAuthDrawer) => set({ showAuthDrawer }),
}));
