import { ApiError } from '@/api/errors';
import { errorCopy } from '@/lib/errors/copy';
import { File } from 'expo-file-system';
import {
  ImageManipulator,
  type ImageManipulatorContext,
  type ImageRef,
  SaveFormat,
} from 'expo-image-manipulator';
import {
  getSignatureDecodedSize,
  validateSignatureBase64Input,
} from './signature-base64';

const SIGNATURE_LONG_EDGE = 1600;
const SIGNATURE_TARGET_BYTES = 1024 * 1024;
const SIGNATURE_JPEG_QUALITIES = [0.85, 0.7, 0.55] as const;
const SIGNATURE_PREPARATION_ERROR_COPY =
  "We couldn't prepare this photo. Retry, or retake your signature.";

export interface PreparedSignatureImage {
  uri: string;
  base64: string;
  byteCount: number;
}

class SignatureImagePreparationError extends Error {}

export function deleteSignatureImage(uri: string | undefined): void {
  if (uri?.startsWith('blob:')) {
    URL.revokeObjectURL(uri);
    return;
  }
  if (!uri?.startsWith('file://')) return;
  try {
    new File(uri).delete();
  } catch {
    // Cache cleanup must not prevent retrying or leaving the screen.
  }
}

export async function prepareSignatureImage(capture: {
  uri: string;
  width: number;
  height: number;
}): Promise<PreparedSignatureImage> {
  let context: ImageManipulatorContext | undefined;
  let image: ImageRef | undefined;
  try {
    context = ImageManipulator.manipulate(capture.uri);
    if (Math.max(capture.width, capture.height) > SIGNATURE_LONG_EDGE) {
      context.resize(
        capture.width >= capture.height
          ? { width: SIGNATURE_LONG_EDGE }
          : { height: SIGNATURE_LONG_EDGE },
      );
    }
    image = await context.renderAsync();
    for (const compress of SIGNATURE_JPEG_QUALITIES) {
      // Each attempt encodes the same resized image, avoiding repeated JPEG loss.
      const result = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress,
        base64: true,
      });
      const byteCount = getSignatureDecodedSize(result.base64 ?? '');
      if (byteCount > SIGNATURE_TARGET_BYTES) {
        deleteSignatureImage(result.uri);
        continue;
      }
      const validated = validateSignatureBase64Input(result.base64 ?? '');
      if (!validated.ok) {
        deleteSignatureImage(result.uri);
        throw new SignatureImagePreparationError(
          SIGNATURE_PREPARATION_ERROR_COPY,
        );
      }
      return { uri: result.uri, base64: validated.value, byteCount };
    }
    throw new SignatureImagePreparationError(
      'This photo is still too large after compression. Please retake your signature.',
    );
  } catch (cause) {
    if (cause instanceof SignatureImagePreparationError) throw cause;
    throw new SignatureImagePreparationError(SIGNATURE_PREPARATION_ERROR_COPY, {
      cause,
    });
  } finally {
    image?.release();
    context?.release();
  }
}

export function signatureErrorCopy(cause: unknown): string {
  if (cause instanceof SignatureImagePreparationError) return cause.message;

  const apiError = cause instanceof ApiError ? cause : undefined;
  if (apiError?.status === 413) {
    return 'The signature image was rejected as too large. Please retake it, or use Help if this continues.';
  }
  const data = apiError?.data as
    { errors?: { signatureBase64?: unknown } } | undefined;
  if (
    apiError?.status === 422 &&
    typeof data?.errors?.signatureBase64 === 'string'
  ) {
    return 'The signature image was rejected. Retake a clear photo on white paper, or use Help if this continues.';
  }
  return errorCopy(cause, {
    api: 'wealth/kyc/signature',
    fallback:
      "We couldn't upload your signature. Retry with this photo, or use Help if it keeps failing.",
  });
}
