import { persistStorage } from '@/store/persistence';

/**
 * Storage key for the support install ID. Listed in `INSTALL_SCOPED_KEYS`
 * (store/persistence/storage.*.ts) so logout and account switches keep it:
 * the ID belongs to this installation, not to whoever is signed in.
 */
export const INSTALL_ID_STORAGE_KEY = 'support-install-id-storage-key';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let cachedInstallId: string | null = null;

export function isUuidV4(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4.test(value);
}

/**
 * RFC 4122 v4 UUID from CSPRNG bytes. `crypto.getRandomValues` is installed by
 * `react-native-get-random-values` in `index.js` before anything renders.
 * Returns null rather than falling back to `Math.random` — a weak ID is worse
 * than skipping one sync.
 */
export function createUuidV4(
  getRandomValues: (bytes: Uint8Array<ArrayBuffer>) => void = (bytes) => {
    globalThis.crypto.getRandomValues(bytes);
  },
): string | null {
  try {
    const bytes = new Uint8Array(16);
    getRandomValues(bytes);
    if (bytes.every((byte) => byte === 0)) return null;
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return [
      hex.slice(0, 4).join(''),
      hex.slice(4, 6).join(''),
      hex.slice(6, 8).join(''),
      hex.slice(8, 10).join(''),
      hex.slice(10, 16).join(''),
    ].join('-');
  } catch {
    return null;
  }
}

/**
 * Random, app-scoped ID for this installation. Not a hardware identifier:
 * no IMEI, serial, Android ID or advertising ID. It survives logout, and is
 * regenerated when app storage is cleared or the app is reinstalled.
 */
export function getInstallId(): string | null {
  if (cachedInstallId) return cachedInstallId;

  try {
    const stored = persistStorage.getItem(INSTALL_ID_STORAGE_KEY);
    if (isUuidV4(stored)) {
      cachedInstallId = stored;
      return stored;
    }
  } catch {
    // Storage unreadable: fall through and mint one for this process.
  }

  const created = createUuidV4();
  if (!created) return null;

  try {
    void persistStorage.setItem(INSTALL_ID_STORAGE_KEY, created);
  } catch {
    // Still usable for this process; the next launch mints a new one.
  }
  cachedInstallId = created;
  return created;
}
