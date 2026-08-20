import {
  useFundsQuery,
  useHoldingsQuery,
  useInvestmentOrderQuery,
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  FundDetailsResponse,
  InvestmentOrderDetailsResponse,
  WealthHolding,
} from '@/api/types/wealth';
import { useRefetchOnRefocus } from '@/hooks/shared';
import { resolveAccumulatedValue } from '@/lib/wealth/sip-accumulated-value';
import { resolveSipMoney } from '@/lib/wealth/sip-money';
import { useMemo } from 'react';

/**
 * Resolves everything the SIP detail screen renders for one investment order.
 *
 * Why this is not a single query: `GET /wealth/investment-order/:id` returns
 * `sipId, fundId, fundName, startDate, amount, frequency, nextInstallmentDate,
 * status, bankId` — it carries **no ISIN and no holdings**. So the fund itself
 * and the money figures have to come from the two endpoints that do have them:
 *
 *   - `GET /wealth/funds`     → fund identity + allocation, matched on ISIN
 *   - `GET /wealth/holdings`  → invested / market value, matched on ISIN
 *
 * The ISIN is recovered from the orders list, which is the only response that
 * pairs an order id with its `isin`.
 */

export type SipFundDetailsState =
  /** No order id in the route. */
  | { kind: 'invalid' }
  /** A request the screen depends on is still in flight. */
  | { kind: 'loading' }
  /** The order itself could not be loaded. Retryable. */
  | { kind: 'order-error' }
  /**
   * A read the fund depends on failed — the orders list (which carries the
   * ISIN) or the fund list itself. Retryable, and emphatically not a verdict
   * about the fund: a rate limit or a dropped request used to surface as "this
   * fund is no longer offered" for a perfectly live SIP, which is the same
   * failure wearing a much more alarming hat.
   */
  | { kind: 'lookup-error' }
  /**
   * Every lookup finished and the fund is genuinely not resolvable — the order
   * carries no ISIN, or the ISIN is absent from the configured fund list
   * (delisted, inactive, or unmapped). Only reachable after every read
   * succeeded, never while they are pending and never when one failed.
   */
  | { kind: 'fund-unavailable' }
  | { kind: 'ready'; data: SipFundDetailsData };

export interface SipFundDetailsData {
  order: InvestmentOrderDetailsResponse;
  isin: string;
  fund: FundDetailsResponse;
  /** Display name, preferring the fund record over the order's copy. */
  fundName: string;
  /** Null when this SIP has no holding yet — a new SIP has not been debited. */
  holding: WealthHolding | null;
  /**
   * Everything this order has put in, from whichever source can attribute it —
   * see `resolveSipMoney`. Null only when none can; screens render that as ₹0.
   */
  investedValue: number | null;
  /**
   * What this order alone has debited, summed off its own transactions.
   * Null until it has a debited instalment. See `resolveAccumulatedValue` for
   * why the holding's invested amount cannot answer this.
   */
  accumulatedValue: number | null;
  currentValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  /** Null when the backend publishes no allocation for this fund. */
  allocation: { type: string; percentage: number }[] | null;
}

function normalizeIsin(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toUpperCase();
}

export interface UseSipFundDetails {
  state: SipFundDetailsState;
  /**
   * The order itself, whenever it could be read — including when the fund could
   * not be.
   *
   * The two are independent facts and the screen needs them separately: the
   * order alone is enough to say what this SIP is waiting on and where it
   * resumes, and gating that behind a fund lookup is what made a rate-limited
   * funds list look like a SIP the user could no longer continue.
   */
  order: InvestmentOrderDetailsResponse | undefined;
  /** True while a manual refresh is in flight over already-rendered data. */
  refreshing: boolean;
  refetch: () => Promise<void>;
}

export function useSipFundDetails(orderId: string): UseSipFundDetails {
  const enabled = Boolean(orderId);
  const orderQuery = useInvestmentOrderQuery(orderId, { enabled });
  // Only consulted for the ISIN the details response omits.
  const ordersQuery = useWealthOrdersQuery({ enabled });

  // A placed order can fail later — a purchase plan fails, or the nightly
  // reconciliation moves it — and this screen stays mounted in the stack
  // meanwhile. Coming back to it re-reads the status rather than showing the
  // one that was true when it was opened.
  useRefetchOnRefocus(orderQuery.refetch, enabled);

  const isin = useMemo(() => {
    const fromDetails = normalizeIsin(orderQuery.data?.isin);
    if (fromDetails) return fromDetails;
    const row = ordersQuery.data?.data.find((order) => order.id === orderId);
    return normalizeIsin(row?.isin);
  }, [orderQuery.data?.isin, ordersQuery.data?.data, orderId]);

  /**
   * The order's fund by product id — the identity the *detail* response does
   * carry, and the one the funds list keys its rows on as well.
   *
   * The ISIN is only ever published by the orders list, so resolving the fund
   * through it alone made this screen depend on a row it does not control: an
   * order the list endpoint omits (it filters cancelled orders, and has been
   * seen not to return every order transactions refer to) had no ISIN to find,
   * and the fund came back "unavailable" for a SIP whose own record names its
   * fund outright.
   */
  const fundId = useMemo(() => {
    const fromDetails = orderQuery.data?.fundId?.trim();
    if (fromDetails) return fromDetails;
    const row = ordersQuery.data?.data.find((order) => order.id === orderId);
    return row?.fundId?.trim() ?? '';
  }, [orderQuery.data?.fundId, ordersQuery.data?.data, orderId]);

  const canResolveFund = Boolean(isin) || Boolean(fundId);
  const fundsQuery = useFundsQuery({ enabled: enabled && canResolveFund });
  const holdingsQuery = useHoldingsQuery({
    enabled: enabled && canResolveFund,
  });
  // Per-order money. Not gated on the ISIN: an order's own debits are readable
  // before its fund has been resolved.
  const transactionsQuery = useTransactionsQuery({ enabled });

  /**
   * This order's own contributions.
   *
   * Matched on the backend's order id first, then on the route's. The details
   * response and the orders list have been seen to carry different ids for the
   * same order, and transactions are stamped with whichever the provider used.
   */
  const accumulatedValue = useMemo(() => {
    const rows = transactionsQuery.data?.data;
    return (
      resolveAccumulatedValue(rows, orderQuery.data?.investmentOrderId) ??
      resolveAccumulatedValue(rows, orderId)
    );
  }, [
    transactionsQuery.data?.data,
    orderQuery.data?.investmentOrderId,
    orderId,
  ]);

  /** ISIN first — it is the exact key — then the order's own product id. */
  const fund = useMemo(() => {
    const rows = fundsQuery.data;
    if (!rows) return undefined;
    const byIsin = isin
      ? rows.find((row) => normalizeIsin(row.isin) === isin)
      : undefined;
    if (byIsin) return byIsin;
    return fundId
      ? rows.find((row) => row.fundId.trim() === fundId)
      : undefined;
  }, [fundsQuery.data, isin, fundId]);

  /**
   * The ISIN this screen renders with: the order's own when it has one, and
   * otherwise the one belonging to the fund resolved above. Holdings are keyed
   * by ISIN, and so is every screen this one links to.
   */
  const resolvedIsin = isin || normalizeIsin(fund?.isin);

  const holding = useMemo(
    () =>
      holdingsQuery.data?.holdings.find(
        (row) => normalizeIsin(row.isin) === resolvedIsin,
      ) ?? null,
    [holdingsQuery.data?.holdings, resolvedIsin],
  );

  /**
   * True only when this order is the only one feeding its fund.
   *
   * A holding is keyed by ISIN, so its figures belong to every order behind it.
   * Until that is ruled out they cannot be attributed to this SIP — and an
   * orders list that has not been read rules nothing out, so an absent list
   * answers false rather than assuming this is the only order.
   */
  const soleOrderOnFund = useMemo(() => {
    const rows = ordersQuery.data?.data;
    if (!rows || !resolvedIsin) return false;
    return (
      rows.filter((row) => normalizeIsin(row.isin) === resolvedIsin).length ===
      1
    );
  }, [ordersQuery.data?.data, resolvedIsin]);

  const state = useMemo<SipFundDetailsState>(() => {
    if (!orderId) return { kind: 'invalid' };

    if (orderQuery.data === undefined) {
      return orderQuery.isError ? { kind: 'order-error' } : { kind: 'loading' };
    }

    // Either identity can still arrive from the orders list; keep waiting.
    if (!canResolveFund) {
      if (ordersQuery.isLoading || ordersQuery.isFetching) {
        return { kind: 'loading' };
      }
      // The list is the only response pairing an order with its ISIN — so with
      // no `fundId` on the detail either, a read failed rather than the order
      // being unmapped.
      if (ordersQuery.data === undefined) return { kind: 'lookup-error' };
      return { kind: 'fund-unavailable' };
    }

    if (!fundsQuery.data) {
      // A failed fund list says nothing about this fund: retry, don't declare.
      return fundsQuery.isError
        ? { kind: 'lookup-error' }
        : { kind: 'loading' };
    }

    if (!fund) return { kind: 'fund-unavailable' };

    /*
      The order's own `holdings` block first, then the fund's holding when this
      is its only order, and this order's debited instalments last — see
      `resolveSipMoney`. Reading invested off the transactions page alone is
      what printed a dash beside a current value the screen already had: that
      page attributes nothing to an order whose instalments have scrolled off
      it.
    */
    const money = resolveSipMoney({
      orderMoney: orderQuery.data.holdings,
      accumulatedValue,
      holding,
      soleOrderOnFund,
    });

    const allocation =
      fund.allocation && fund.allocation.length > 0
        ? fund.allocation
            .filter((item) => Number.isFinite(item.percentage))
            .map((item) => ({
              type: String(item.type ?? ''),
              percentage: Number(item.percentage),
            }))
        : null;

    return {
      kind: 'ready',
      data: {
        order: orderQuery.data,
        isin: resolvedIsin,
        fund,
        fundName:
          fund.schemeName?.trim() ||
          fund.fundName?.trim() ||
          orderQuery.data.fundName?.trim() ||
          'Your fund',
        holding,
        accumulatedValue,
        ...money,
        allocation: allocation && allocation.length > 0 ? allocation : null,
      },
    };
  }, [
    orderId,
    orderQuery.data,
    orderQuery.isError,
    ordersQuery.data,
    ordersQuery.isLoading,
    ordersQuery.isFetching,
    canResolveFund,
    resolvedIsin,
    fundsQuery.data,
    fundsQuery.isError,
    fund,
    holding,
    soleOrderOnFund,
    accumulatedValue,
  ]);

  const refreshing =
    (orderQuery.isFetching && !orderQuery.isLoading) ||
    (fundsQuery.isFetching && !fundsQuery.isLoading) ||
    (holdingsQuery.isFetching && !holdingsQuery.isLoading) ||
    (transactionsQuery.isFetching && !transactionsQuery.isLoading);

  const refetch = async (): Promise<void> => {
    // This action also recovers a successfully-read but currently unmapped
    // fund, so it deliberately refreshes every source — sequentially, never as
    // a same-tick fan-out.
    await orderQuery.refetch();
    await ordersQuery.refetch();
    await transactionsQuery.refetch();
    if (canResolveFund) {
      await fundsQuery.refetch();
      await holdingsQuery.refetch();
    }
  };

  return { state, order: orderQuery.data, refreshing, refetch };
}
