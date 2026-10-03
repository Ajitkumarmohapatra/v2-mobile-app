import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  PlaceWithdrawalPayload,
  PlaceWithdrawalResponse,
  VerifyWithdrawalPayload,
  WealthTransactionDetail,
  WithdrawableFolio,
  WithdrawalPayoutBank,
  WithdrawalPreview,
} from '@/api/types/wealth';
import { normalizeWealthTransactionDetail } from './normalizers';
import { wealthGet, wealthPath, wealthPost } from './wealth-http';

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function requiredString(raw: Record<string, unknown>, field: string): string {
  const value = raw[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid withdrawal response: missing ${field}`);
  }
  return value.trim();
}

function nonBlankString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function normalizeWithdrawableFolios(raw: unknown): WithdrawableFolio[] {
  const folios = asRecord(raw).folios;
  if (!Array.isArray(folios)) {
    throw new Error('Invalid withdrawable folios response');
  }
  return folios.flatMap((rawFolio) => {
    const folioResponse = asRecord(rawFolio);
    const folioNumber = nonBlankString(folioResponse.folioNumber);
    const withdrawableAmount = Number(folioResponse.withdrawableAmount);
    const hasWithdrawableAmount =
      Number.isFinite(withdrawableAmount) && withdrawableAmount > 0;
    if (!folioNumber || !hasWithdrawableAmount) return [];
    return [
      {
        folioNumber,
        investmentOrderId: nonBlankString(folioResponse.investmentOrderId),
        withdrawableAmount,
      },
    ];
  });
}

function normalizePayoutBank(raw: unknown): WithdrawalPayoutBank | null {
  const payoutBankResponse = asRecord(raw);
  const bankName = nonBlankString(payoutBankResponse.bankName)?.trim();
  if (!bankName) return null;
  return {
    bankName,
    accountLast4:
      nonBlankString(payoutBankResponse.accountLast4)?.trim() ?? null,
    isVerified: payoutBankResponse.isVerified === true,
  };
}

function normalizeWithdrawalPreview(raw: unknown): WithdrawalPreview {
  const previewResponse = asRecord(raw);
  return {
    payoutBank: normalizePayoutBank(previewResponse.payoutBank),
    tradeDate: requiredString(previewResponse, 'tradeDate'),
    tradesToday: previewResponse.tradesToday === true,
    usuallyPaidOutBy: requiredString(previewResponse, 'usuallyPaidOutBy'),
    latestBy: requiredString(previewResponse, 'latestBy'),
  };
}

function withdrawalPath(withdrawalId: string, action: 'otp' | 'verify') {
  return wealthPath(
    `/withdrawals/${encodeURIComponent(withdrawalId)}/${action}`,
  );
}

export function getWithdrawableFoliosApi(
  config?: CustomAxiosRequestConfig,
): Promise<WithdrawableFolio[]> {
  return wealthGet<unknown>(wealthPath('/folios'), config).then(
    normalizeWithdrawableFolios,
  );
}

export function getWithdrawalPreviewApi(
  investmentOrderId: string | null,
  config?: CustomAxiosRequestConfig,
): Promise<WithdrawalPreview> {
  const queryString = investmentOrderId
    ? `?${new URLSearchParams({ investmentOrderId })}`
    : '';
  return wealthGet<unknown>(
    wealthPath(`/withdrawals/preview${queryString}`),
    config,
  ).then(normalizeWithdrawalPreview);
}

export function placeWithdrawalApi(
  payload: PlaceWithdrawalPayload,
): Promise<PlaceWithdrawalResponse> {
  return wealthPost<unknown, PlaceWithdrawalPayload>(
    wealthPath('/withdrawals'),
    payload,
  ).then((raw) => {
    const placedResponse = asRecord(raw);
    return {
      withdrawalId: requiredString(placedResponse, 'withdrawalId'),
      requestId: requiredString(placedResponse, 'requestId'),
    };
  });
}

export function resendWithdrawalOtpApi(withdrawalId: string): Promise<string> {
  return wealthPost<unknown, Record<string, never>>(
    withdrawalPath(withdrawalId, 'otp'),
    {},
  ).then((raw) => requiredString(asRecord(raw), 'requestId'));
}

export function verifyWithdrawalApi({
  withdrawalId,
  requestId,
  otpCode,
}: VerifyWithdrawalPayload): Promise<WealthTransactionDetail> {
  return wealthPost<unknown, Omit<VerifyWithdrawalPayload, 'withdrawalId'>>(
    withdrawalPath(withdrawalId, 'verify'),
    { requestId, otpCode },
  ).then(normalizeWealthTransactionDetail);
}
