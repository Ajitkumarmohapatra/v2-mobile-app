import type { WealthPreVerificationResponse } from '@/api/types/wealth';

import { wealthPath, wealthPost } from './wealth-http';

export interface TriggerWealthPreVerificationPayload {
  panNumber?: string;
}

const PAN_NUMBER_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

function normalizePanNumber(value: string | null | undefined): string {
  return (value ?? '').trim().toUpperCase();
}

export function triggerWealthPreVerificationApi(
  payload: TriggerWealthPreVerificationPayload = {},
): Promise<WealthPreVerificationResponse> {
  const rawPan = normalizePanNumber(payload.panNumber);
  const body: TriggerWealthPreVerificationPayload = {};

  if (rawPan) {
    if (!PAN_NUMBER_REGEX.test(rawPan)) {
      return Promise.reject(
        new Error('PAN details are required before wealth pre-verification.'),
      );
    }
    body.panNumber = rawPan;
  }

  return wealthPost<
    WealthPreVerificationResponse,
    TriggerWealthPreVerificationPayload
  >(wealthPath('/pre-verification'), body).then((data) => {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        '[wealth] POST /pre-verification full response body:\n',
        JSON.stringify(data, null, 2),
      );
    }
    return data;
  });
}
