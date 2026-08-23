import type { V1StorageStatus } from './v1-storage.native';

/**
 * v1 had no keystore and no MMKV on web, so there is no encrypted instance to
 * recover from. Both versions persist to localStorage under the same keys, so
 * the web build needs no bridge — and can always answer definitively.
 */
export type { V1StorageStatus };

export function v1StorageStatus(): V1StorageStatus {
  return 'absent';
}

export function readV1Item(_name: string): string | null {
  return null;
}

export function removeV1Item(_name: string): void {
  /* noop */
}

export function clearV1Session(): void {
  /* noop */
}
