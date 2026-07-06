import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

/**
 * MMKV-backed persistence adapter for zustand `persist`.
 * MMKV is synchronous and fast; we wrap it in the async StateStorage shape.
 */
const mmkv = createMMKV({ id: 'blinkmoney.app' });

export const persistStorage: StateStorage = {
  getItem: (name) => mmkv.getString(name) ?? null,
  setItem: (name, value) => mmkv.set(name, value),
  removeItem: (name) => {
    mmkv.remove(name);
  },
};

export function clearAllStorage(): void {
  mmkv.clearAll();
}

export default persistStorage;
