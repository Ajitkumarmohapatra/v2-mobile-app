import type { StateStorage } from 'zustand/middleware';

/** localStorage-backed adapter for the web target. */
export const persistStorage: StateStorage = {
  getItem: (name) => {
    try {
      return globalThis.localStorage?.getItem(name) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      globalThis.localStorage?.setItem(name, value);
    } catch {
      /* noop */
    }
  },
  removeItem: (name) => {
    try {
      globalThis.localStorage?.removeItem(name);
    } catch {
      /* noop */
    }
  },
};

export function clearAllStorage(): void {
  try {
    globalThis.localStorage?.clear();
  } catch {
    /* noop */
  }
}

export default persistStorage;
