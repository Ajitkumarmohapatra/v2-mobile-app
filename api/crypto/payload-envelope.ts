import { getRuntimeConfig } from '@/config/env';

/**
 * Hybrid request-body encryption — identical envelope to the web client.
 *
 * AES-256-CBC encrypts the JSON body; the AES key is wrapped with the backend's
 * RSA-OAEP (SHA-256) public key. Runs on Web Crypto (`crypto.subtle`), which on
 * native is provided by `react-native-quick-crypto` (installed in `index.js`
 * before any API call).
 */

export interface HybridPayloadCipher {
  encryptedKey: string;
  iv: string;
  encrypted: string;
}

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      '[PayloadEncryption] Web Crypto unavailable. Ensure react-native-quick-crypto install() runs in index.js before any API call.',
    );
  }
  return subtle;
}

function publicKeyPemFromBody(base64Body: string): string {
  return `-----BEGIN PUBLIC KEY-----\n${base64Body.trim()}\n-----END PUBLIC KEY-----`;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/, '')
    .replace(/-----END PUBLIC KEY-----/, '')
    .replace(/\s/g, '');
  const standardB64 = b64.replace(/-/g, '+').replace(/_/g, '/');
  const binary = globalThis.atob(standardB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++)
    binary += String.fromCharCode(bytes[i]!);
  return globalThis.btoa(binary);
}

function ivToBase64(iv: Uint8Array): string {
  if (iv.byteOffset === 0 && iv.byteLength === iv.buffer.byteLength) {
    return arrayBufferToBase64(iv.buffer as ArrayBuffer);
  }
  return arrayBufferToBase64(
    iv.buffer.slice(
      iv.byteOffset,
      iv.byteOffset + iv.byteLength,
    ) as ArrayBuffer,
  );
}

function normalizeKeyFromEnv(raw: string): string {
  let t = raw.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    t = t.slice(1, -1).trim();
  }
  return t.replace(/\s/g, '');
}

function getPayloadEncKey(): string {
  return normalizeKeyFromEnv(getRuntimeConfig().payloadEncKey ?? '');
}

function looksLikeRsaSpkiBase64(s: string): boolean {
  const t = normalizeKeyFromEnv(s);
  if (t.length < 200) return false;
  return /^[A-Za-z0-9+/=_-]+=*$/.test(t);
}

export function isPayloadEncryptionConfigured(): boolean {
  return looksLikeRsaSpkiBase64(getPayloadEncKey());
}

let cachedKey: CryptoKey | null = null;
let cachedKeyBody: string | null = null;

async function getRsaOaepPublicKey(): Promise<CryptoKey> {
  const body = getPayloadEncKey();
  if (cachedKey && cachedKeyBody === body) return cachedKey;
  const subtle = getSubtle();
  cachedKeyBody = body;
  cachedKey = await subtle.importKey(
    'spki',
    pemToArrayBuffer(publicKeyPemFromBody(body)),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );
  return cachedKey;
}

async function encryptFromBuffer(
  payloadBuffer: Uint8Array,
): Promise<HybridPayloadCipher> {
  const subtle = getSubtle();
  const publicKey = await getRsaOaepPublicKey();

  const aesKey = await subtle.generateKey(
    { name: 'AES-CBC', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
  const iv = new Uint8Array(16);
  globalThis.crypto.getRandomValues(iv);

  const encryptedPayload = await subtle.encrypt(
    { name: 'AES-CBC', iv },
    aesKey,
    Uint8Array.from(payloadBuffer) as BufferSource,
  );
  const rawAesKey = await subtle.exportKey('raw', aesKey);
  const encryptedKey = await subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    rawAesKey as ArrayBuffer,
  );

  return {
    encryptedKey: arrayBufferToBase64(encryptedKey),
    iv: ivToBase64(iv),
    encrypted: arrayBufferToBase64(encryptedPayload),
  };
}

/** Encrypt any JSON-serializable value as the request body. */
export async function encryptJsonBody(
  data: unknown,
): Promise<HybridPayloadCipher> {
  if (!isPayloadEncryptionConfigured()) {
    throw new Error('[PayloadEncryption] RSA public key missing or invalid.');
  }
  return encryptFromBuffer(
    new TextEncoder().encode(JSON.stringify(data === undefined ? null : data)),
  );
}
