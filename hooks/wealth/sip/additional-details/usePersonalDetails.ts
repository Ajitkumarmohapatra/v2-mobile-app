import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useGetUserQuery,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import type { UpdateUserDto } from '@/api/types/user.types';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { openSupportEmail } from '@/lib/support';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { useUserStore } from '@/store/user';

const FLOW = 'wealth_additional_details';

export function usePersonalDetails(onComplete: () => void) {
  const user = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const routed = useRef(false);

  const [fatherName, setFatherName] = useState(user?.fatherName ?? '');
  const [address, setAddress] = useState(user?.addressLine1 ?? '');
  const [pincode, setPincode] = useState(user?.pincode ?? '');
  const [aadhaarLastFour, setAadhaarLastFour] = useState(
    user?.aadhaarLastFour ?? '',
  );
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const classified = useMemo(
    () => classifyAdditionalDetailFields(evaluation.data?.missingFields ?? []),
    [evaluation.data?.missingFields],
  );
  const personalFields = new Set(classified.personal);
  const shows = {
    family:
      personalFields.has('father_name') || personalFields.has('spouse_name'),
    address: personalFields.has('address'),
    aadhaar: personalFields.has('aadhaar_number'),
  };

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);
    setFatherName(current.fatherName ?? '');
    setAddress(current.addressLine1 ?? '');
    setPincode(current.pincode ?? '');
    setAadhaarLastFour(current.aadhaarLastFour ?? '');
  }, [profile.data, setUser]);

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }
    const stage = resolveAdditionalDetailsStage(classified);
    if (stage !== 'kyc') return;
    routed.current = true;
    onComplete();
  }, [classified, evaluation.data, onComplete]);

  useEffect(() => {
    if (profile.error) {
      logApiError(profile.error, {
        api: 'users/:id',
        flow: FLOW,
        screen: 'details_personal',
        action: 'load_profile',
        safePayload: { user_id_present: Boolean(user?.id) },
      });
    }
    if (evaluation.error) {
      logApiError(evaluation.error, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'details_personal',
        action: 'load_requirements',
        safePayload: {},
      });
    }
  }, [evaluation.error, profile.error, user?.id]);

  const canSubmit = Boolean(
    user?.id &&
    classified.personal.length > 0 &&
    classified.mcq.length === 0 &&
    classified.unsupported.length === 0 &&
    (!shows.family || fatherName.trim().length >= 2) &&
    (!shows.address ||
      (address.trim().length >= 5 && /^\d{6}$/.test(pincode))) &&
    (!shows.aadhaar || /^\d{4}$/.test(aadhaarLastFour)) &&
    !submitting,
  );

  const runSubmit = useCallback(async () => {
    if (!canSubmit || !user?.id) return;
    setError(undefined);
    setSubmitting(true);
    const data: UpdateUserDto = {};
    if (shows.family) data.fatherName = fatherName.trim();
    if (shows.address) {
      data.addressLine1 = address.trim();
      data.pincode = pincode;
    }
    if (shows.aadhaar) data.aadhaarLastFour = aadhaarLastFour;

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(data).length,
      is_mcq: false,
    });

    try {
      await update.mutateAsync({ id: user.id, data });
      const [refreshedProfile, refreshedEvaluation] = await Promise.all([
        profile.refetch({ throwOnError: true }),
        evaluation.refetch({ throwOnError: true }),
      ]);
      if (refreshedProfile.data) setUser(refreshedProfile.data);
      if (!refreshedEvaluation.data?.complete) {
        throw new Error('Additional details remain incomplete');
      }
      routed.current = true;
      onComplete();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: 'details_personal',
        action: 'save_and_recheck',
        safePayload: { fields_count: Object.keys(data).length },
      });
      setError(
        errorCopy(cause, {
          api: 'users/:id',
          fallback: "We couldn't save your personal details. Please retry.",
        }),
      );
    } finally {
      setSubmitting(false);
    }
  }, [
    aadhaarLastFour,
    address,
    canSubmit,
    evaluation,
    fatherName,
    onComplete,
    pincode,
    profile,
    setUser,
    shows.aadhaar,
    shows.address,
    shows.family,
    update,
    user?.id,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);
  const submit = useCallback(async () => {
    try {
      await guardedSubmit();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: 'details_personal',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setError("We couldn't save your personal details. Please retry.");
      setSubmitting(false);
    }
  }, [guardedSubmit]);

  const runRetry = useCallback(async () => {
    setRetrying(true);
    try {
      await Promise.all([
        profile.refetch({ throwOnError: true }),
        evaluation.refetch({ throwOnError: true }),
      ]);
    } finally {
      setRetrying(false);
    }
  }, [evaluation, profile]);

  const guardedRetry = useSubmitGuard(runRetry);
  const retryLoad = useCallback(async () => {
    try {
      await guardedRetry();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'details_personal',
        action: 'retry',
        safePayload: { unexpected: true },
      });
      setRetrying(false);
    }
  }, [guardedRetry]);

  return {
    shows,
    fatherName,
    setFatherName,
    address,
    setAddress,
    pincode,
    setPincode: (value: string) =>
      setPincode(value.replace(/\D/g, '').slice(0, 6)),
    aadhaarLastFour,
    setAadhaarLastFour: (value: string) =>
      setAadhaarLastFour(value.replace(/\D/g, '').slice(0, 4)),
    canSubmit,
    submit,
    error,
    loading: submitting,
    initialLoading:
      !userHydrated ||
      (Boolean(user?.id) &&
        (profile.isLoading || evaluation.isLoading || !evaluation.data)),
    loadError:
      profile.isError || evaluation.isError
        ? "We couldn't load your KYC requirements."
        : classified.mcq.length > 0
          ? 'Complete the previous details step before continuing.'
          : classified.unsupported.length > 0
            ? 'Some required identity details need support before you can continue.'
            : undefined,
    blocked: classified.unsupported.length > 0,
    needsMcq: classified.mcq.length > 0,
    sessionMissing: userHydrated && !user?.id,
    retrying,
    retryLoad,
    openHelp: () => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED, {
        is_mcq: false,
      });
      openSupportEmail({ flow: FLOW, screen: 'details_personal' });
    },
  };
}
