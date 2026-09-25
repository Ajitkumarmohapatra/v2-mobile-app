export const SIGNATURE_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export const SIGNATURE_MAX_UPLOAD_BYTES = 1024 * 1024;

export type SignatureImageType = 'image/png' | 'image/jpeg';

const SIGNATURE_DATA_URL_REGEX = /^data:image\/(?:png|jpe?g);base64,/i;

const PNG_BASE64_PREFIX = /^iVBORw0KGgo/;
const JPEG_BASE64_PREFIX = /^\/9j\//;

export type SignatureBase64ValidationResult =
  { ok: true; value: string } | { ok: false; message: string };

function normalizeSignatureBase64(value: string): string {
  return value.trim().replace(/\s+/g, '');
}

function extractSignaturePayload(value: string): string | null {
  const normalized = normalizeSignatureBase64(value);
  if (normalized.toLowerCase().startsWith('data:')) {
    if (!SIGNATURE_DATA_URL_REGEX.test(normalized)) return null;
    return normalized.replace(SIGNATURE_DATA_URL_REGEX, '');
  }
  return normalized;
}

export function getSignatureDecodedSize(payload: string): number {
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

export function detectSignatureImageType(
  payload: string,
): SignatureImageType | null {
  if (PNG_BASE64_PREFIX.test(payload)) return 'image/png';
  if (JPEG_BASE64_PREFIX.test(payload)) return 'image/jpeg';
  return null;
}

function isValidSignaturePayload(payload: string): boolean {
  if (payload.length < 4 || payload.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]*={0,2}$/.test(payload);
}

export function validateSignatureBase64Input(
  value: string,
): SignatureBase64ValidationResult {
  const normalized = normalizeSignatureBase64(value);
  if (!normalized) {
    return { ok: false, message: 'Please capture a signature first.' };
  }

  const payload = extractSignaturePayload(normalized);
  if (payload === null) {
    return {
      ok: false,
      message: 'Unsupported signature image format. Retake as JPG or PNG.',
    };
  }
  if (!payload || !isValidSignaturePayload(payload)) {
    return { ok: false, message: 'Could not read the captured image. Retake.' };
  }
  if (getSignatureDecodedSize(payload) > SIGNATURE_MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      message: 'Signature image is too large. Please retake the photo.',
    };
  }
  return { ok: true, value: normalized };
}

export interface OutgoingSignatureOptions {
  minBytes?: number;
}

export function prepareOutgoingSignature(
  value: string,
  { minBytes = 0 }: OutgoingSignatureOptions = {},
): SignatureBase64ValidationResult {
  const payload = extractSignaturePayload(value);
  if (
    !payload ||
    !isValidSignaturePayload(payload) ||
    !detectSignatureImageType(payload)
  ) {
    return { ok: false, message: 'Could not read the signature. Try again.' };
  }

  const decodedBytes = getSignatureDecodedSize(payload);
  if (decodedBytes > SIGNATURE_MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: 'Signature image is too large. Please retake the photo.',
    };
  }

  if (decodedBytes < minBytes) {
    return {
      ok: false,
      message: "We couldn't read that signature. Please try again.",
    };
  }

  return { ok: true, value: payload };
}
