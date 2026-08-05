import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { ApiError } from '@/api/errors';
import {
  useGetUserQuery,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import type { UpdateUserDto } from '@/api/types/user.types';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { openSupportEmail } from '@/lib/support';
import {
  ADDRESS_MAX_LENGTH,
  getAddressError,
  hasUnsupportedAddressChars,
  normalizeAddress,
  sanitizeAddressInput,
} from '@/lib/utils/address';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsNextStep,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { readKycGate } from '@/lib/wealth/kyc-gate';
import { useUserStore } from '@/store/user';
import { useQueryClient } from '@tanstack/react-query';

const FLOW = 'wealth_additional_details';

const KYC_GATE_ERROR = "We couldn't check your KYC status. Please retry.";

/**
 * Both outcomes mean "personal details are done". Which one it is depends on
 * the KYC gate alone — this step's own result says nothing about it.
 */
export type PersonalDetailsDestination = 'kyc' | 'consent';

export function usePersonalDetails(
  onComplete: (destination: PersonalDetailsDestination) => void,
) {
  const user = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const queryClient = useQueryClient();
  const routed = useRef(false);
  const seeded = useRef(false);
  // Screens pass an inline arrow, so keeping `onComplete` out of the effect's
  // deps is what stops a re-render from tearing down an in-flight gate read.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  /**
   * Where a user with no personal details left goes next. The details gate is
   * already satisfied at this point, so the answer is the KYC gate's alone.
   */
  const resolveDestination =
    useCallback(async (): Promise<PersonalDetailsDestination> => {
      const step = resolveAdditionalDetailsNextStep({
        missingFields: [],
        kycNeeded: await readKycGate(queryClient),
      });
      // `missingFields: []` can only yield one of these two.
      return step === 'kyc' ? 'kyc' : 'consent';
    }, [queryClient]);

  const [fatherName, setFatherName] = useState(user?.fatherName ?? '');
  // Prefilled values come from KYC/CAS and can predate these rules, so they are
  // sanitised on the way in too — otherwise a stored address with unsupported
  // characters would sit in the field silently blocking submission.
  const [address, setAddress] = useState(() =>
    sanitizeAddressInput(user?.addressLine1 ?? ''),
  );
  const [addressTouched, setAddressTouched] = useState(false);
  const [addressCharsDropped, setAddressCharsDropped] = useState(false);
  const [pincode, setPincode] = useState(user?.pincode ?? '');
  const [aadhaarLastFour, setAadhaarLastFour] = useState(
    user?.aadhaarLastFour ?? '',
  );
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  /** Reading the KYC gate for a user who owes no personal details on arrival. */
  const [resolvingNextStep, setResolvingNextStep] = useState(false);
  const [nextStepError, setNextStepError] = useState<string>();
  // Structural sharing means a refetch of unchanged truth keeps the same object
  // identity, so the retry needs its own signal to re-run the gate read.
  const [gateAttempt, setGateAttempt] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<{
    fatherName?: string;
    address?: string;
    pincode?: string;
    aadhaarLastFour?: string;
  }>({});
  const [shakeSignal, setShakeSignal] = useState({
    fatherName: 0,
    address: 0,
    pincode: 0,
    aadhaarLastFour: 0,
  });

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
    // Seed the form once. A later refetch (retry, refocus, post-submit) must
    // not overwrite what the user is part-way through typing.
    if (seeded.current) return;
    seeded.current = true;
    setFatherName(current.fatherName ?? '');
    setAddress(sanitizeAddressInput(current.addressLine1 ?? ''));
    setPincode(current.pincode ?? '');
    setAadhaarLastFour(current.aadhaarLastFour ?? '');
  }, [profile.data, setUser]);

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }
    const stage = resolveAdditionalDetailsStage(classified);
    if (stage !== 'kyc') return;
    // Latched before the await so a re-render mid-read cannot start a second.
    routed.current = true;
    setResolvingNextStep(true);
    setNextStepError(undefined);
    void resolveDestination()
      .then((destination) => onCompleteRef.current(destination))
      .catch((cause) => {
        logApiError(cause, {
          api: 'wealth/kyc/evaluation',
          flow: FLOW,
          screen: 'details_personal',
          action: 'read_kyc_gate',
          safePayload: {},
        });
        // Nothing was decided, so let a retry ask again rather than sending the
        // user to a screen picked without an answer.
        routed.current = false;
        setNextStepError(KYC_GATE_ERROR);
      })
      .finally(() => setResolvingNextStep(false));
  }, [classified, evaluation.data, gateAttempt, resolveDestination]);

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

  const addressError = shows.address ? getAddressError(address) : null;
  /** Shown only once the user has committed the value, not while typing. */
  const visibleAddressError = addressTouched ? addressError : undefined;

  const canSubmit = Boolean(
    user?.id &&
    classified.personal.length > 0 &&
    classified.mcq.length === 0 &&
    classified.unsupported.length === 0 &&
    (!shows.family || fatherName.trim().length >= 2) &&
    (!shows.address || (!addressError && /^\d{6}$/.test(pincode))) &&
    (!shows.aadhaar || /^\d{4}$/.test(aadhaarLastFour)) &&
    !submitting,
  );

  const changeAddress = useCallback((value: string) => {
    const sanitized = sanitizeAddressInput(value);
    // Tell the user why characters disappeared instead of dropping them
    // silently. Cleared as soon as they type something acceptable.
    setAddressCharsDropped(hasUnsupportedAddressChars(value));
    setFieldErrors((current) => ({ ...current, address: undefined }));
    setAddress(sanitized);
  }, []);

  const blurAddress = useCallback(() => {
    setAddressTouched(true);
    // Commit the canonical value: trailing space allowed while typing is not
    // part of the address.
    setAddress((current) => normalizeAddress(current));
  }, []);

  const runSubmit = useCallback(async () => {
    const nextErrors = {
      fatherName:
        shows.family && fatherName.trim().length < 2
          ? "Enter your father's name"
          : undefined,
      address: shows.address && addressError ? addressError : undefined,
      pincode:
        shows.address && !/^\d{6}$/.test(pincode)
          ? 'Enter a valid 6-digit pin code'
          : undefined,
      aadhaarLastFour:
        shows.aadhaar && !/^\d{4}$/.test(aadhaarLastFour)
          ? 'Enter the last 4 digits of Aadhaar'
          : undefined,
    };
    setFieldErrors(nextErrors);
    const firstInvalid = (
      ['fatherName', 'address', 'pincode', 'aadhaarLastFour'] as const
    ).find((field) => Boolean(nextErrors[field]));
    if (firstInvalid) {
      setShakeSignal((current) => ({
        ...current,
        [firstInvalid]: current[firstInvalid] + 1,
      }));
      haptics.error();
      return;
    }
    if (!canSubmit || !user?.id) return;
    setError(undefined);
    setSubmitting(true);
    const data: UpdateUserDto = {};
    if (shows.family) data.fatherName = fatherName.trim();
    if (shows.address) {
      // Already within the 110 the KYC provider accepts, so nothing is lost
      // downstream by its `.slice()`.
      data.addressLine1 = normalizeAddress(address);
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
      // The save landed. A KYC gate that will not answer is a separate failure
      // from a rejected save, and must not be reported as one — the user's
      // details are stored and only the next screen is undecided.
      let destination: PersonalDetailsDestination;
      try {
        destination = await resolveDestination();
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/kyc/evaluation',
          flow: FLOW,
          screen: 'details_personal',
          action: 'read_kyc_gate',
          safePayload: { after_save: true },
        });
        setError(`Your details are saved. ${KYC_GATE_ERROR}`);
        haptics.error();
        return;
      }
      routed.current = true;
      onComplete(destination);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: 'details_personal',
        action: 'save_and_recheck',
        safePayload: { fields_count: Object.keys(data).length },
      });
      // A 400 means the server rejected the values themselves — retrying the
      // same input cannot help, so ask the user to correct them instead. The
      // backend's own message is never surfaced.
      const rejected = cause instanceof ApiError && cause.status === 400;
      if (rejected && shows.address) setAddressTouched(true);
      setError(
        rejected
          ? 'Some details could not be accepted. Check your address and try again.'
          : errorCopy(cause, {
              api: 'users/:id',
              fallback: "We couldn't save your personal details. Please retry.",
            }),
      );
      // The API does not identify which field it rejected. Keep the inline
      // error and semantic feedback, but do not shake an arbitrary field.
      haptics.error();
    } finally {
      setSubmitting(false);
    }
  }, [
    aadhaarLastFour,
    address,
    addressError,
    canSubmit,
    evaluation,
    fatherName,
    onComplete,
    pincode,
    profile,
    resolveDestination,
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
      haptics.error();
      setSubmitting(false);
    }
  }, [guardedSubmit]);

  const runRetry = useCallback(async () => {
    setRetrying(true);
    // Re-arm the mount effect so a failed gate read is asked again rather than
    // staying stuck on the error state.
    setNextStepError(undefined);
    routed.current = false;
    setGateAttempt((attempt) => attempt + 1);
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
    fieldErrors,
    shakeSignal,
    fatherName,
    setFatherName: (value: string) => {
      setFieldErrors((current) => ({ ...current, fatherName: undefined }));
      setFatherName(value);
    },
    address,
    setAddress: changeAddress,
    blurAddress,
    addressError: visibleAddressError,
    addressCharsDropped,
    addressMaxLength: ADDRESS_MAX_LENGTH,
    pincode,
    setPincode: (value: string) => {
      setFieldErrors((current) => ({ ...current, pincode: undefined }));
      setPincode(value.replace(/\D/g, '').slice(0, 6));
    },
    aadhaarLastFour,
    setAadhaarLastFour: (value: string) => {
      setFieldErrors((current) => ({
        ...current,
        aadhaarLastFour: undefined,
      }));
      setAadhaarLastFour(value.replace(/\D/g, '').slice(0, 4));
    },
    canSubmit,
    submit,
    error,
    loading: submitting,
    initialLoading:
      !userHydrated ||
      resolvingNextStep ||
      (Boolean(user?.id) &&
        (profile.isLoading || evaluation.isLoading || !evaluation.data)),
    loadError:
      profile.isError || evaluation.isError
        ? "We couldn't load your KYC requirements."
        : classified.mcq.length > 0
          ? 'Complete the previous details step before continuing.'
          : classified.unsupported.length > 0
            ? 'Some required identity details need support before you can continue.'
            : nextStepError,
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
