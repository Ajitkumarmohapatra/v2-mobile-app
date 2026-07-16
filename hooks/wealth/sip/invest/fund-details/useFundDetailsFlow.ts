import { useEffect, useState } from 'react';

import { useLocalSearchParams } from 'expo-router';

import { useFundDetails } from '@/api/queries/wealth/useFundDetails';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import type { FundInDepthDetails } from '@/api/types/wealth';
import type { FundDetailsTab } from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { logApiError } from '@/lib/observability';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

const FLOW = 'sip_fund_details';

export interface UseFundDetailsFlow {
  data: FundInDepthDetails | undefined;
  /** Single flag covering fund-resolution + in-depth fetch. */
  loading: boolean;
  error: boolean;
  refetch: () => void;
  activeTab: FundDetailsTab;
  setActiveTab: (tab: FundDetailsTab) => void;
}

/**
 * Fund-details step. Resolves the target ISIN (route param → draft → default
 * configured fund), then fetches in-depth details (MOCKED — no backend API).
 * Presentational tabs read from `data`.
 */
export function useFundDetailsFlow(): UseFundDetailsFlow {
  const params = useLocalSearchParams<{ isin?: string }>();
  const draftIsin = useInvestmentOrderFlowStore((s) => s.draft?.isin ?? null);
  const [activeTab, setActiveTab] = useState<FundDetailsTab>('overview');

  // Only fetch the default fund when we have no explicit ISIN to resolve one.
  const routeOrDraftIsin = params.isin?.trim() || draftIsin || null;
  const defaultFund = useFundDetails({ enabled: !routeOrDraftIsin });
  const isin = routeOrDraftIsin ?? defaultFund.data?.isin ?? null;

  const inDepth = useFundInDepth(isin);

  useEffect(() => {
    if (inDepth.isError && inDepth.error) {
      logApiError(inDepth.error, {
        api: 'wealth/funds/:isin/details',
        flow: FLOW,
        screen: 'fund_details',
        action: 'fetch_fund_details',
        safePayload: { mocked: true },
      });
    }
  }, [inDepth.isError, inDepth.error]);

  return {
    data: inDepth.data,
    loading:
      (!routeOrDraftIsin && defaultFund.isLoading) ||
      (!!isin && inDepth.isLoading),
    error: defaultFund.isError || inDepth.isError,
    refetch: () => {
      if (!routeOrDraftIsin) defaultFund.refetch();
      inDepth.refetch();
    },
    activeTab,
    setActiveTab,
  };
}
