import {
  readV1Item,
  removeV1Item,
  v1StorageStatus,
} from '@/store/persistence/v1-storage';
import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

/**
 * MMKV-backed persistence adapter for zustand `persist`.
 * MMKV is synchronous and fast; we wrap it in the async StateStorage shape.
 */
const mmkv = createMMKV({ id: 'blinkmoney.app' });

/**
 * Keys already migrated (or checked and found absent) this process.
 *
 * The copy-up below is idempotent, but a miss costs an MMKV lookup on every
 * rehydrate; this keeps it to one per key per launch.
 */
const v1Checked = new Set<string>();

/**
 * v2 persist name -> the v1 name holding the same thing.
 *
 * Renaming a persist key normally means the shape changed too, so a rename is
 * NOT migrated by default — hydrating one shape into another is worse than
 * starting clean. An entry belongs here only when both sides have been read and
 * the persisted payloads are actually interchangeable.
 *
 * `theme` qualifies: v1 partialized to `{ themePreference }` and v2 persists a
 * state whose only serialisable field is the same `themePreference`, with the
 * same `'system' | 'light' | 'dark'` union. Without it, everyone who had chosen
 * dark mode silently gets handed back to `system` on update.
 *
 * Deliberately absent, because the shapes genuinely differ:
 *  - `onboarding-storage-key` -> `onboarding-bootstrap-storage-key`
 *  - `wealth-bank-fetch-session-storage-key` -> `wealth-bank-fetch-storage-key`
 */
const V1_KEY_ALIASES: Readonly<Record<string, string>> = {
  theme: 'theme-storage-key',
};

/**
 * Read a v1 value for `name` and adopt it as v2's own.
 *
 * A v1 → v2 store update keeps every file on disk but v2 opens a different
 * MMKV instance, so without this every persisted store rehydrates empty and the
 * app treats a long-standing user as a brand-new install — see
 * `v1-storage.ts` for why.
 *
 * The v1 copy is removed only after the value is verifiably readable from v2's
 * instance. If the write did not stick, the original stays put and the next
 * launch tries again.
 */
function adoptV1Value(name: string): string | null {
  if (v1Checked.has(name)) return null;

  // Marked checked only once v1 has given a real answer. Latching before this
  // would let one unavailable keystore read — a device that has rebooted and
  // not been unlocked yet — permanently convince this process that an upgraded
  // user has no v1 data.
  if (v1StorageStatus() !== 'available') return null;
  v1Checked.add(name);

  const v1Name = V1_KEY_ALIASES[name] ?? name;
  const v1Value = readV1Item(v1Name);
  if (!v1Value) return null;

  mmkv.set(name, v1Value);
  if (mmkv.getString(name) === v1Value) removeV1Item(v1Name);

  return v1Value;
}

export const persistStorage: StateStorage = {
  getItem: (name) => mmkv.getString(name) ?? adoptV1Value(name),
  setItem: (name, value) => {
    // Anything written now supersedes v1's copy, so stop looking for it.
    v1Checked.add(name);
    mmkv.set(name, value);
  },
  removeItem: (name) => {
    v1Checked.add(name);
    mmkv.remove(name);
    removeV1Item(V1_KEY_ALIASES[name] ?? name);
  },
};

const INSTALL_SCOPED_KEYS = new Set([
  'referral-attribution-storage-key',
  'install-attribution-storage-key',
  'avatar-storage-key',
  'welcome-story-storage-key',
  'support-install-id-storage-key',
]);

/** Wipe every persisted store except the install-scoped keys above. */
export function clearAllStorage(): void {
  for (const key of mmkv.getAllKeys()) {
    if (INSTALL_SCOPED_KEYS.has(key)) continue;
    mmkv.remove(key);
  }
}

export default persistStorage;
