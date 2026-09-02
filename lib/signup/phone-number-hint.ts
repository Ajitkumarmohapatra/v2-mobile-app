import { logDebug, logWarn } from '@/lib/observability/logging';
import { isValidIndianMobile } from '@/lib/utils';
import {
  PhoneNumberHintErrorCodes,
  showPhoneNumberHintAsync,
  type PhoneNumberHint,
} from 'expo-phone-number-hint';

export type PhoneNumberHintStatus =
  'filled' | 'canceled' | 'unusable' | 'no_hint' | 'unavailable' | 'failed';

export interface PhoneNumberHintOutcome {
  status: PhoneNumberHintStatus;
  digits: string | null;
  errorCode?: string;
}

export function pickerWasShown(status: PhoneNumberHintStatus): boolean {
  return status === 'canceled' || status === 'unusable';
}

function errorCodeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

function parseIndianMobileDigits(value: string): string | null {
  const raw = value.trim();
  const digits = raw.replace(/\D/g, '');
  let national: string;

  if (raw.startsWith('+')) {
    if (!digits.startsWith('91')) return null;
    national = digits.slice(2);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    national = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    national = digits.slice(1);
  } else if (digits.length === 10) {
    national = digits;
  } else {
    return null;
  }

  return isValidIndianMobile(national) ? national : null;
}

function digitsFromIndianHint(hint: PhoneNumberHint): string | null {
  const rawNumber = hint.number.trim();
  const candidate =
    hint.e164 ??
    (rawNumber.startsWith('+') || hint.regionCode?.toUpperCase() === 'IN'
      ? rawNumber
      : null);

  return candidate ? parseIndianMobileDigits(candidate) : null;
}

/** Never blocks signup; failures fall back to manual entry. */
export async function getPhoneNumberHint(): Promise<PhoneNumberHintOutcome> {
  try {
    const result = await showPhoneNumberHintAsync();

    if (result.canceled) {
      logDebug('[phone-number-hint] picker dismissed');
      return { status: 'canceled', digits: null };
    }

    const digits = digitsFromIndianHint(result.hint);
    if (!digits) {
      logWarn('[phone-number-hint] hint is not a usable Indian mobile');
      return { status: 'unusable', digits: null };
    }

    logDebug('[phone-number-hint] hint accepted');
    return { status: 'filled', digits };
  } catch (error) {
    const errorCode = errorCodeOf(error);
    const status: PhoneNumberHintStatus =
      errorCode === PhoneNumberHintErrorCodes.NO_HINT_AVAILABLE
        ? 'no_hint'
        : errorCode === PhoneNumberHintErrorCodes.PLAY_SERVICES_UNAVAILABLE ||
            errorCode === PhoneNumberHintErrorCodes.UNAVAILABLE
          ? 'unavailable'
          : 'failed';

    logWarn(
      `[phone-number-hint] ${status}; manual entry remains available`,
      error,
    );
    return { status, digits: null, errorCode };
  }
}
