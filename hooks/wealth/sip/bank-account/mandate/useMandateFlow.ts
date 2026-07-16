import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';

import {
  useAdditionalDetailsEvaluationQuery,
  useMandateStatusQuery,
  useMandateUrlMutation,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { ROUTES } from '@/lib/routes';
import {
  useInvestmentOrderFlowStore,
  useWealthMandateSessionStore,
} from '@/store/wealth';

const APPROVED = 'APPROVED';
const FAILED = new Set(['REJECTED', 'CANCELLED']);

export function useMandateFlow() {
  const investmentOrderId = useInvestmentOrderFlowStore(
    (s) => s.draft?.investmentOrderId,
  );
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);
  const resetSession = useWealthMandateSessionStore(
    (s) => s.resetMandateSession,
  );
  const urlMutation = useMandateUrlMutation();
  const [launched, setLaunched] = useState(false);
  const [error, setError] = useState<string>();
  const statusQuery = useMandateStatusQuery(investmentOrderId ?? '', {
    enabled: Boolean(investmentOrderId && launched),
    refetchInterval: 2500,
  });
  const mandateApproved =
    statusQuery.data?.status?.toUpperCase() === APPROVED ||
    session.status?.toUpperCase() === APPROVED;
  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: mandateApproved,
  });
  const kycQuery = useWealthKycEvaluationQuery({ enabled: mandateApproved });

  useEffect(() => {
    const status = statusQuery.data?.status?.toUpperCase() ?? null;
    if (status)
      setSession({
        investmentOrderId: investmentOrderId ?? null,
        status,
        failureReason: statusQuery.data?.failureReason ?? null,
      });
    if (statusQuery.error)
      logApiError(statusQuery.error, {
        api: 'wealth/investment-order/:id/mandate/status',
        flow: 'wealth_mandate',
        screen: 'mandate_feedback',
        action: 'poll_status',
        safePayload: { investment_order_id: investmentOrderId },
      });
  }, [investmentOrderId, setSession, statusQuery.data, statusQuery.error]);

  useEffect(() => {
    if (detailsQuery.error)
      logApiError(detailsQuery.error, {
        api: 'wealth/additional-details/evaluation',
        flow: 'wealth_mandate',
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
    if (kycQuery.error)
      logApiError(kycQuery.error, {
        api: 'wealth/kyc/evaluation',
        flow: 'wealth_mandate',
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
  }, [detailsQuery.error, investmentOrderId, kycQuery.error]);

  async function start() {
    if (!investmentOrderId) {
      setError('Your investment setup is incomplete.');
      return;
    }
    setError(undefined);
    if (session.investmentOrderId !== investmentOrderId) resetSession();
    try {
      const result = await urlMutation.mutateAsync(investmentOrderId);
      if (!result.url) throw new Error('Missing mandate URL');
      setSession({
        investmentOrderId,
        redirectUrl: result.url,
        status: 'CREATED',
        failureReason: null,
      });
      setLaunched(true);
      await WebBrowser.openBrowserAsync(result.url);
      await statusQuery.refetch();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order/:id/mandate/url',
        flow: 'wealth_mandate',
        screen: 'mandate_feedback',
        action: 'start_mandate',
        safePayload: { investment_order_id: investmentOrderId },
      });
      setError("We couldn't start AutoPay. Please try again.");
    }
  }

  const status =
    (statusQuery.data?.status ?? session.status)?.toUpperCase() ?? null;
  const approved = status === APPROVED;
  const resolvingNextStep =
    approved &&
    (detailsQuery.isLoading ||
      detailsQuery.isFetching ||
      kycQuery.isLoading ||
      kycQuery.isFetching);
  const nextStepFailed = approved && (detailsQuery.isError || kycQuery.isError);
  const nextRoute =
    !approved || resolvingNextStep || nextStepFailed
      ? null
      : !detailsQuery.data?.complete
        ? ROUTES.sipAdditionalDetails
        : kycQuery.data?.kycNeeded
          ? ROUTES.digilocker
          : ROUTES.investConfirm;
  return {
    start,
    retry: async () => {
      if (nextStepFailed) {
        await Promise.all([detailsQuery.refetch(), kycQuery.refetch()]);
        return;
      }
      await start();
    },
    status,
    approved,
    failed: status ? FAILED.has(status) : false,
    failureReason: statusQuery.data?.failureReason ?? session.failureReason,
    loading:
      urlMutation.isPending ||
      (launched && statusQuery.isFetching && !status) ||
      resolvingNextStep,
    pending:
      launched && status !== null && status !== APPROVED && !FAILED.has(status),
    error:
      error ??
      (nextStepFailed
        ? "AutoPay succeeded, but we couldn't resolve the next step."
        : undefined),
    nextRoute,
  };
}
