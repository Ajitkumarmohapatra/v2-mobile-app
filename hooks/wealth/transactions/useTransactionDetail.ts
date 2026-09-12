import {
  useFundsQuery,
  useTransactionDetailQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import {
  TransactionTone,
  type WealthTransactionDetail,
} from '@/api/types/wealth';
import type { TransactionDetailRow } from '@/components/app/wealth/transactions/detail/transaction-detail-rows';
import {
  findFundByIsin,
  fundDisplayName,
} from '@/lib/wealth/fund-display-name';
import {
  formatDetailDate,
  formatNav,
  formatPaidFrom,
  formatTransactionAmount,
  formatUnits,
  isWithdrawal,
  orderKindChipLabel,
  transactionStatusLabel,
  transactionTone,
} from '@/lib/wealth/transaction-display';
import {
  buildTransactionTimeline,
  type TransactionTimelineItem,
} from '@/lib/wealth/transaction-timeline';
import { useMemo } from 'react';

export interface TransactionDetailView {
  detail: WealthTransactionDetail;
  /** Formatted rupee amount for the hero. */
  amount: string;
  /** Fund-card subtitle — asset classes, or the fund house as published. */
  fundTags: string[];
  fundDisplayName: string | null;
  /** Chip copy on the fund card, e.g. `DAILY • SIP`. */
  kindLabel: string | null;
  /** Backend `statusLabel`, or the status's own name on a legacy payload. */
  statusLabel: string;
  /** Backend `tone`, or the status's own tone on a legacy payload. */
  tone: TransactionTone | null;
  headline: string;
  timeline: TransactionTimelineItem[];
  actionTitle: string | null;
  actionBody: string | null;
  /** The `Details` section, in design order. */
  rows: TransactionDetailRow[];
}

/**
 * Everything the transaction detail screen renders.
 *
 * The view model does no classifying: status, tone, headline, action copy and
 * every timeline step arrive decided by core-server. What happens here is
 * formatting (rupees, units, NAV, dates) and one join — the goal, which lives
 * on the investment order rather than on the transaction.
 */
export function useTransactionDetail(transactionId: string | null | undefined) {
  const query = useTransactionDetailQuery(transactionId);
  const detail = query.data ?? null;

  // Only for the goal chip, and only for an investment: the orders list is
  // already in cache on every route that reaches this screen, so this adds no
  // request in practice and simply shows nothing if it has not loaded.
  const orders = useWealthOrdersQuery({
    enabled: !!detail?.investmentOrderId,
  });

  // The detail endpoint publishes the fund house (`amcs`) but not the asset mix
  // the card subtitles with. The mix is on the funds catalogue, which the
  // invest flow already holds, keyed by the ISIN this transaction carries.
  const funds = useFundsQuery({ enabled: !!detail?.isin });

  const fund = useMemo(
    () => findFundByIsin(funds.data, detail?.isin),
    [detail?.isin, funds.data],
  );

  const fundTags = useMemo(() => {
    const isin = detail?.isin?.trim().toUpperCase();
    // Matched here rather than through `pickFundFromList`, which falls back to
    // the default scheme when an ISIN is unknown. That fallback is right when
    // choosing a fund to buy and wrong here: it would print another fund's
    // asset mix under this transaction's own name.
    const fund = isin
      ? funds.data?.find((item) => item.isin?.trim().toUpperCase() === isin)
      : undefined;
    const assetClasses = (fund?.allocation ?? [])
      .map((slice) => slice.type?.trim())
      .filter((type): type is string => !!type);
    return assetClasses.length ? assetClasses : (detail?.amcs ?? []);
  }, [detail?.amcs, detail?.isin, funds.data]);

  const goal = useMemo(() => {
    const orderId = detail?.investmentOrderId?.trim().toLowerCase();
    if (!orderId) return null;
    const order = orders.data?.data?.find(
      (item) => item.id?.trim().toLowerCase() === orderId,
    );
    return order?.goal?.trim() || null;
  }, [detail?.investmentOrderId, orders.data]);

  const view = useMemo<TransactionDetailView | null>(() => {
    if (!detail) return null;

    const withdrawal = isWithdrawal(detail.type);

    const rows: TransactionDetailRow[] = [
      {
        key: 'folio',
        label: 'Folio number',
        value: detail.folioNumber,
        copyable: true,
      },
      {
        key: 'txn',
        label: 'Transaction ID',
        value: detail.txnId,
        copyable: true,
      },
      {
        key: 'units',
        // The same field carries units bought and units sold; only the word
        // for it differs, and the backend does not send that word.
        label: withdrawal ? 'Units redeemed' : 'Units allotted',
        value: formatUnits(detail.allottedUnits),
      },
      { key: 'nav', label: 'NAV', value: formatNav(detail.purchasedPrice) },
      {
        key: 'nav-date',
        label: 'NAV date',
        value: formatDetailDate(detail.tradedOn),
      },
      {
        key: 'bank',
        label: withdrawal ? 'Credited to' : 'Paid from',
        value: formatPaidFrom(detail.bankName, detail.accountLast4),
      },
    ];

    // The goal belongs to the SIP, not to the withdrawal that sold its units,
    // so the row only exists where it means something.
    if (!withdrawal) {
      rows.push({ key: 'goal', label: 'Goal', value: goal, chip: true });
    }

    const statusLabel = transactionStatusLabel(
      detail.statusLabel,
      detail.status,
    );
    const tone = transactionTone(detail.tone, detail.status);
    const failed = tone === TransactionTone.ERROR;

    return {
      detail,
      amount: formatTransactionAmount(detail.amount),
      fundTags,
      fundDisplayName: detail.fundName
        ? fundDisplayName(fund, detail.fundName)
        : null,
      kindLabel: orderKindChipLabel(detail.frequencyLabel, detail.orderKind),
      statusLabel,
      tone,
      headline: detail.headline?.trim() || statusLabel,
      timeline: buildTransactionTimeline(detail),
      actionTitle: failed ? detail.actionTitle : null,
      actionBody: failed ? detail.actionBody : null,
      rows,
    };
  }, [detail, fund, fundTags, goal]);

  return {
    view,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    refetch: query.refetch,
  };
}
