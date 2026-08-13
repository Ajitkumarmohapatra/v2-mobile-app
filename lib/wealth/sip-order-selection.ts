import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { isSetupIncompleteSipStatus } from './sip-order-status';

type OrderRow = Pick<InvestmentOrderListItem, 'id' | 'status' | 'createdAt'>;

function createdAtMs(row: OrderRow): number {
  const value = Date.parse(String(row.createdAt ?? ''));
  return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
}

/**
 * Newest first, by the server's own timestamps.
 *
 * Position in the response is not a promise: the list is seeded locally after
 * an upsert and re-ordered by whatever the refetch returns, so "the first row"
 * is not the same claim as "the newest order".
 *
 * A row whose `createdAt` cannot be read is sorted *behind* every dated one —
 * an unknown date must never outrank a real one — and undated rows keep their
 * relative order so the result stays stable.
 */
function newestFirst(rows: readonly OrderRow[]): OrderRow[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aTime = createdAtMs(a.row);
      const bTime = createdAtMs(b.row);
      const aDated = Number.isFinite(aTime);
      const bDated = Number.isFinite(bTime);
      if (aDated && bDated) return bTime - aTime || a.index - b.index;
      if (aDated !== bDated) return aDated ? -1 : 1;
      return a.index - b.index;
    })
    .map((entry) => entry.row);
}

/**
 * Which order the post-amount steps (PAN, email, bank) belong to.
 *
 * Users routinely have more than one order on file — a SIP abandoned halfway
 * through setup stays in the list forever, and starting a fresh one while it is
 * still pending is a thing they are allowed to do. So this answers with the
 * order the *current run* is about, in this order of preference:
 *
 *   1. the one the flow is already carrying (the route's id, remembered as the
 *      setup context) — but only while it is genuinely still in setup, so a
 *      finished SIP can never be resurrected by a stale context;
 *   2. the newest order still in setup — the one they were last working on,
 *      which for "start another SIP while the first is pending" is the new one;
 *   3. the newest order of any kind, which answers the only other question
 *      asked of this id: whether the amount step is behind the user.
 *
 * Never a bare `rows[0]`: that could hand these steps a live or cancelled SIP,
 * and the bank step would then refuse to continue an order that is already over.
 */
export function resolveActiveSetupOrderId(
  rows: readonly OrderRow[] | null | undefined,
  rememberedOrderId: string,
): string | null {
  const usable = (rows ?? []).filter((row) => row.id?.trim());
  if (usable.length === 0) return null;

  const inSetup = newestFirst(
    usable.filter((row) => isSetupIncompleteSipStatus(row.status)),
  );

  const remembered = rememberedOrderId.trim();
  if (remembered) {
    const match = inSetup.find((row) => row.id.trim() === remembered);
    if (match) return match.id.trim();
  }

  if (inSetup.length > 0) return inSetup[0].id.trim();
  return newestFirst(usable)[0]?.id.trim() ?? null;
}
