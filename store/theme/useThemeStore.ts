import { persistStorage } from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeState {
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
}

const THEME_SCHEMA_VERSION = 1;
const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

export function migrateThemePreference(
  persisted: unknown,
  version: number,
): { themePreference: ThemePreference } {
  const stored = (persisted as { themePreference?: unknown } | null)
    ?.themePreference;
  if (version < 1 && stored === 'system') {
    return { themePreference: DEFAULT_THEME_PREFERENCE };
  }
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return { themePreference: stored };
  }
  return { themePreference: DEFAULT_THEME_PREFERENCE };
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themePreference: DEFAULT_THEME_PREFERENCE,
      setThemePreference: (themePreference) => set({ themePreference }),
    }),
    {
      name: 'theme',
      storage: createJSONStorage(() => persistStorage),
      partialize: (state) => ({ themePreference: state.themePreference }),
      version: THEME_SCHEMA_VERSION,
      migrate: migrateThemePreference,
    },
  ),
);
