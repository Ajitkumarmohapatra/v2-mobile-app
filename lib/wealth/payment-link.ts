export const PAYMENT_LINK_STALE_MS = 15 * 60_000;

export const PAYMENT_REQUEST_LATCH_MS = 5_000;

export const PAYMENT_LINK_UNCHANGED_RETRY_MS = 30_000;

export const PAYMENT_COLLECT_WINDOW_MS = 30 * 60_000;

const lastRequestAtByOrder = new Map<string, number>();

export function claimPaymentRequestSlot(
  investmentOrderId: string,
  now: number = Date.now(),
): boolean {
  const lastAt = lastRequestAtByOrder.get(investmentOrderId);
  if (lastAt !== undefined && now - lastAt < PAYMENT_REQUEST_LATCH_MS) {
    return false;
  }

  lastRequestAtByOrder.forEach((at, id) => {
    if (now - at >= PAYMENT_REQUEST_LATCH_MS) lastRequestAtByOrder.delete(id);
  });

  lastRequestAtByOrder.set(investmentOrderId, now);
  return true;
}

export function releasePaymentRequestSlot(investmentOrderId: string): void {
  lastRequestAtByOrder.delete(investmentOrderId);
}

export function isPaymentLinkFresh(
  issuedAt: number | null,
  now: number = Date.now(),
): boolean {
  return paymentLinkRemainingMs(issuedAt, now) > 0;
}

/** Milliseconds of life left in a link, floored at 0. */
export function paymentLinkRemainingMs(
  issuedAt: number | null,
  now: number = Date.now(),
): number {
  if (issuedAt === null) return 0;
  return Math.max(0, issuedAt + PAYMENT_LINK_STALE_MS - now);
}
