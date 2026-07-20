import { useCallback, useEffect, useRef, useState } from 'react';

import { router } from 'expo-router';

import { useWealthKycStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { getKycStatusOutcome } from '@/lib/wealth/kyc-flow';
import { useWealthKycSessionStore } from '@/store/wealth';

const FLOW = 'wealth_kyc';
const MAX_STATUS_FAILURES = 5;

export function useKycRedirectFlow() {
  const session = useWealthKycSessionStore((state) => state.session);
  const hydrated = useWealthKycSessionStore((state) => state._hasHydrated);
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);
  const closed = useRef(false);
  const failures = useRef(0);
  const [statusError, setStatusError] = useState<string>();

  const url = session.redirectUrl;
  const validUrl = Boolean(url?.startsWith('https://'));
  const status = useWealthKycStatusQuery({
    enabled: hydrated && validUrl,
    refetchInterval: hydrated && validUrl ? 2000 : false,
  });

  const finish = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: true });
    router.back();
  }, [setSession]);

  const cancel = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setSession({ awaitingExternalReturn: false });
    router.back();
  }, [setSession]);

  useEffect(() => {
    if (!status.data) return;
    failures.current = 0;
    setStatusError(undefined);
    setSession({
      lastStatus: status.data.status,
      completedSteps: status.data.completedSteps,
    });
    if (getKycStatusOutcome(status.data.status) !== 'pending') finish();
  }, [finish, setSession, status.data]);

  useEffect(() => {
    if (!status.error) return;
    failures.current += 1;
    logApiError(status.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_redirect',
      action: 'poll_status',
      safePayload: { consecutive_failures: failures.current },
    });
    if (failures.current >= MAX_STATUS_FAILURES) {
      setStatusError(
        "We couldn't refresh your KYC status. Close this page and retry.",
      );
    }
  }, [status.error]);

  return {
    url: validUrl ? url : null,
    title:
      session.nextStep === 'ESIGN_REDIRECT' ? 'Complete e-sign' : 'DigiLocker',
    finish,
    cancel,
    statusError,
  };
}
