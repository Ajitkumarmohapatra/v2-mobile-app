/** Bytes of entropy behind a seed — 24 hex characters. */
const SEED_BYTES = 12;

const HEX = '0123456789abcdef';

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

/**
 * 32-bit FNV-1a. Not a security hash — just a cheap, stable, one-way squeeze of
 * the user id so the persisted store never holds an actual identifier.
 */
function fnv1a(value: string, offset: number): string {
  let hash = offset;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * A fresh, opaque avatar seed. Derived from CSPRNG bytes (`index.js` installs
 * `react-native-get-random-values` before anything renders) and from no user
 * data at all — never a phone number, PAN, email or user id.
 */
export function createAvatarSeed(): string {
  try {
    const bytes = new Uint8Array(SEED_BYTES);
    globalThis.crypto?.getRandomValues?.(bytes);
    if (bytes.some((byte) => byte !== 0)) return toHex(bytes);
  } catch {
    // Fall through — a non-crypto seed is fine for a decorative avatar.
  }

  let out = '';
  for (let i = 0; i < SEED_BYTES * 2; i += 1) {
    out += HEX[Math.floor(Math.random() * 16)];
  }
  return out;
}

/**
 * Storage key for a user's avatar seed, or `null` when there is no user to key
 * on. Namespacing by user is what stops the next person to sign in on this
 * device from inheriting the previous one's face; hashing is what stops the
 * user id itself from being persisted alongside it.
 */
export function avatarIdentityKey(
  userId: string | null | undefined,
): string | null {
  const id = userId?.trim();
  if (!id) return null;
  return `${fnv1a(id, 0x811c9dc5)}${fnv1a(`bm:${id}`, 0x9dc5811c)}`;
}
