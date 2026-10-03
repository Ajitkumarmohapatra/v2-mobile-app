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
import { useRefetchOnRefocus } from '@/hooks/shared';
import { useLatestRef } from '@/lib/utils';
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
import { withdrawalSourceLabel } from '@/lib/wealth/withdrawal';
import { useCallback, useMemo } from 'react';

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
  /** Backend guidance under the timeline; only shown once the order stopped. */
  actionTitle: string | null;
  actionBody: string | null;
  /** The `Details` section, in design order. */
  rows: TransactionDetailRow[];
  withdrawalSource: string;
}

export function useTransactionDetail(transactionId: string | null | undefined) {
  const query = useTransactionDetailQuery(transactionId);
  const detail = query.data ?? null;
  const refetch = query.refetch;
  const detailRef = useLatestRef(detail);
  const refetchIfWithdrawal = useCallback(() => {
    if (isWithdrawal(detailRef.current?.type)) return refetch();
  }, [detailRef, refetch]);
  useRefetchOnRefocus(refetchIfWithdrawal, !!transactionId);
  const orders = useWealthOrdersQuery({
    enabled: !!detail?.investmentOrderId,
  });

  const funds = useFundsQuery({ enabled: !!detail?.isin });

  const fund = useMemo(
    () => findFundByIsin(funds.data, detail?.isin),
    [detail?.isin, funds.data],
  );

  const fundTags = useMemo(() => {
    const isin = detail?.isin?.trim().toUpperCase();

    const fund = isin
      ? funds.data?.find((item) => item.isin?.trim().toUpperCase() === isin)
      : undefined;
    const assetClasses = (fund?.allocation ?? [])
      .map((slice) => slice.type?.trim())
      .filter((type): type is string => !!type);
    return assetClasses.length ? assetClasses : (detail?.amcs ?? []);
  }, [detail?.amcs, detail?.isin, funds.data]);

  const order = useMemo(() => {
    const orderId = detail?.investmentOrderId?.trim().toLowerCase();
    if (!orderId) return undefined;
    return orders.data?.data?.find(
      (item) => item.id?.trim().toLowerCase() === orderId,
    );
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

    if (!withdrawal) {
      rows.push({
        key: 'goal',
        label: 'Goal',
        value: order?.goal?.trim() || null,
        chip: true,
      });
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
      withdrawalSource: withdrawalSourceLabel(detail.investmentOrderId, order),
    };
  }, [detail, fund, fundTags, order]);

  return {
    view,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    refetch: query.refetch,
  };
}
