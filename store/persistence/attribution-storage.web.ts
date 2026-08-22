import type { StateStorage } from 'zustand/middleware';
import { persistStorage } from './storage.web';

/**
 * Web has no Play install referrer and no keystore. Attribution on web comes
 * only from the address bar, which is already public, so there is nothing to
 * encrypt — reuse the ordinary adapter rather than pretending otherwise.
 */
export const attributionStorage: StateStorage = persistStorage;

export function isAttributionStorageEncrypted(): boolean {
  return false;
}

/** No v1 web build persisted attribution, so there is nothing to migrate. */
export function readLegacyInstallAttribution(): string | null {
  return null;
}
