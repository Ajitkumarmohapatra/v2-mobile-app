export const SIGNATURE_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const SIGNATURE_DATA_URL_REGEX = /^data:image\/(?:png|jpe?g);base64,/i;

export type SignatureBase64ValidationResult =
  { ok: true; value: string } | { ok: false; message: string };

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, '');
}

function getPayload(value: string): string | null {
  const normalized = normalize(value);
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

function isValidPayload(payload: string): boolean {
  if (payload.length % 4 === 1) return false;
  return /^[A-Za-z0-9+/]*={0,2}$/.test(payload);
}

export function validateSignatureBase64Input(
  value: string,
): SignatureBase64ValidationResult {
  const normalized = normalize(value);
  if (!normalized) {
    return { ok: false, message: 'Please capture a signature first.' };
  }

  const payload = getPayload(normalized);
  if (payload === null) {
    return {
      ok: false,
      message: 'Unsupported signature image format. Retake as JPG or PNG.',
    };
  }
  if (!payload || !isValidPayload(payload)) {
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
