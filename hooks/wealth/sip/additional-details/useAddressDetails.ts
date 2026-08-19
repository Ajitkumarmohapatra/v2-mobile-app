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
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { openSupportEmail } from '@/lib/support';
import {
  ADDRESS_MAX_LENGTH,
  combineAddressParts,
  getAddressPartsError,
  normalizeAddress,
  splitAddressParts,
  type AddressParts,
} from '@/lib/utils/address';
import { stablePayloadKey } from '@/lib/utils/stable-payload-key';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
  type AdditionalDetailsStep,
} from '@/lib/wealth/additional-details-flow';
import { useUserStore } from '@/store/user';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAdditionalDetailsDestination } from './useAdditionalDetailsDestination';

const FLOW = 'wealth_additional_details';
const SCREEN = 'details_address';

const KYC_GATE_ERROR = "We couldn't check your KYC status. Please retry.";

/** Every field this screen collects, in the order it renders. */
const ADDRESS_FIELDS = ['houseNo', 'line1', 'line2', 'pincode'] as const;

type AddressField = (typeof ADDRESS_FIELDS)[number];

type FieldMessages = Partial<Record<AddressField, string>>;
type FieldSignals = Record<AddressField, number>;

const NO_SIGNALS: FieldSignals = {
  houseNo: 0,
  line1: 0,
  line2: 0,
  pincode: 0,
};

/**
 * Screen 1 of the additional-details step — the postal address.
 *
 * The three address boxes are a UX split and nothing more: they are joined back
 * into the single `addressLine1` attribute on the way out, so the API contract
 * is exactly what it was when this was one free-text field.
 */
export function useAddressDetails(
  onComplete: (destination: AdditionalDetailsStep) => void,
) {
  const user = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const resolveDestination = useAdditionalDetailsDestination();
  const routed = useRef(false);
  const seeded = useRef(false);
  const savedPayloadKeyRef = useRef<string | null>(null);
  // Screens pass an inline arrow, so keeping `onComplete` out of the effect's
  // deps is what stops a re-render from tearing down an in-flight gate read.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  // Prefilled values come from KYC/CAS and can predate the current rules, so
  // they are sanitised on the way in — `splitAddressParts` does it as it splits.
  const [parts, setParts] = useState<AddressParts>(() =>
    splitAddressParts(user?.addressLine1 ?? ''),
  );
  const [touched, setTouched] = useState(false);
  const [pincode, setPincode] = useState(user?.pincode ?? '');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  /** Reading the gates for a user who owes no address on arrival. */
  const [resolvingNextStep, setResolvingNextStep] = useState(false);
  const [nextStepError, setNextStepError] = useState<string>();
  const [nextStepErrorCause, setNextStepErrorCause] = useState<unknown>();
  // Structural sharing means a refetch of unchanged truth keeps the same object
  // identity, so the retry needs its own signal to re-run the gate read.
  const [gateAttempt, setGateAttempt] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldMessages>({});
  const [shakeSignal, setShakeSignal] = useState<FieldSignals>(NO_SIGNALS);
  const profileUnavailable = isQueryUnavailable(profile);
  const evaluationUnavailable = isQueryUnavailable(evaluation);

  const classified = useMemo(
    () => classifyAdditionalDetailFields(evaluation.data?.missingFields ?? []),
    [evaluation.data?.missingFields],
  );

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);
    // Seed the form once. A later refetch (retry, refocus, post-submit) must
    // not overwrite what the user is part-way through typing.
    if (seeded.current) return;
    seeded.current = true;
    setParts(splitAddressParts(current.addressLine1 ?? ''));
    setPincode(current.pincode ?? '');
  }, [profile.data, setUser]);

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }
    // Something on this screen is still owed: stay and collect it.
    if (resolveAdditionalDetailsStage(classified) === 'address') return;
    // Latched before the await so a re-render mid-read cannot start a second.
    routed.current = true;
    setResolvingNextStep(true);
    setNextStepError(undefined);
    setNextStepErrorCause(undefined);
    void resolveDestination(evaluation.data.missingFields)
      .then((destination) => {
        if (!destination) {
          routed.current = false;
          return;
        }
        onCompleteRef.current(destination);
      })
      .catch((cause) => {
        logApiError(cause, {
          api: 'wealth/kyc/evaluation',
          flow: FLOW,
          screen: SCREEN,
          action: 'read_kyc_gate',
          safePayload: {},
        });
        // Nothing was decided, so let a retry ask again rather than sending the
        // user to a screen picked without an answer.
        routed.current = false;
        setNextStepError(KYC_GATE_ERROR);
        setNextStepErrorCause(cause);
      })
      .finally(() => setResolvingNextStep(false));
  }, [classified, evaluation.data, gateAttempt, resolveDestination]);

  useEffect(() => {
    if (profile.error) {
      logApiError(profile.error, {
        api: 'users/:id',
        flow: FLOW,
        screen: SCREEN,
        action: 'load_profile',
        safePayload: { user_id_present: Boolean(user?.id) },
      });
    }
    if (evaluation.error) {
      logApiError(evaluation.error, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: SCREEN,
        action: 'load_requirements',
        safePayload: {},
      });
    }
  }, [evaluation.error, profile.error, user?.id]);

  /**
   * The evaluation says another screen owns whatever is left, so this one is on
   * its way out. Hold the skeleton for the frame before the forwarding effect
   * lands, rather than flashing a form — or a "finish the previous step" card —
   * the user is never meant to act on. A failed gate read clears it, so the
   * retry card can still be reached.
   */
  const forwarding =
    Boolean(evaluation.data) &&
    classified.unsupported.length === 0 &&
    !nextStepError &&
    resolveAdditionalDetailsStage(classified) !== 'address';

  /**
   * The rules that apply to the address as a whole — minimum length, repeated
   * characters, the 100-character ceiling — belong to the joined value, not to
   * any one box, and are reported on line 1.
   */
  const combinedError = getAddressPartsError(parts);
  /** Shown only once the user has committed the value, not while typing. */
  const visibleCombinedError = touched
    ? (combinedError ?? undefined)
    : undefined;

  /** Every reason the form cannot be submitted, in the order fields render. */
  const validationErrors: FieldMessages = useMemo(
    () => ({
      houseNo: parts.houseNo.trim()
        ? undefined
        : 'Enter your house or flat number',
      line1: parts.line1.trim()
        ? (combinedError ?? undefined)
        : 'Enter address line 1',
      line2: undefined,
      pincode: /^\d{6}$/.test(pincode)
        ? undefined
        : 'Enter a valid 6-digit pin code',
    }),
    [combinedError, parts, pincode],
  );

  const canSubmit = Boolean(
    user?.id &&
    classified.address.length > 0 &&
    classified.unsupported.length === 0 &&
    !ADDRESS_FIELDS.some((field) => validationErrors[field]) &&
    !submitting,
  );

  const clearFieldError = useCallback((field: AddressField) => {
    setFieldErrors((current) =>
      current[field] === undefined
        ? current
        : { ...current, [field]: undefined },
    );
  }, []);

  // The `address` variant filters to the same allow-list this file validates
  // with, and names why a character was refused in the field's own message row.
  const changePart = useCallback(
    (field: 'houseNo' | 'line1' | 'line2', value: string) => {
      clearFieldError(field);
      setParts((current) => ({ ...current, [field]: value }));
    },
    [clearFieldError],
  );

  const setHouseNo = useCallback(
    (value: string) => changePart('houseNo', value),
    [changePart],
  );
  const setLine1 = useCallback(
    (value: string) => changePart('line1', value),
    [changePart],
  );
  const setLine2 = useCallback(
    (value: string) => changePart('line2', value),
    [changePart],
  );

  const setPincodeValue = useCallback(
    (value: string) => {
      clearFieldError('pincode');
      setPincode(value);
    },
    [clearFieldError],
  );

  const blurAddress = useCallback(() => setTouched(true), []);

  const runSubmit = useCallback(async () => {
    setFieldErrors(validationErrors);
    const firstInvalid = ADDRESS_FIELDS.find((field) =>
      Boolean(validationErrors[field]),
    );
    if (firstInvalid) {
      setTouched(true);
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

    // The three boxes are one backend attribute. Already within the 110 the KYC
    // provider accepts, so nothing is lost downstream by its `.slice()`.
    const data: UpdateUserDto = {
      addressLine1: normalizeAddress(combineAddressParts(parts)),
      pincode,
    };

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(data).length,
      is_mcq: false,
    });

    const payloadKey = stablePayloadKey({ userId: user.id, ...data });
    let saveSucceeded = savedPayloadKeyRef.current === payloadKey;
    try {
      if (!saveSucceeded) {
        await update.mutateAsync({ id: user.id, data });
        savedPayloadKeyRef.current = payloadKey;
        saveSucceeded = true;
      }
      const refreshedProfile = await profile.refetch({ throwOnError: true });
      const refreshedEvaluation = await evaluation.refetch({
        throwOnError: true,
      });
      if (refreshedProfile.data) setUser(refreshedProfile.data);
      const missing = refreshedEvaluation.data?.missingFields;
      if (!missing) throw new Error('Additional-details truth was unavailable');
      // The save landed. A gate that will not answer is a separate failure from
      // a rejected save, and must not be reported as one — the user's address is
      // stored and only the next screen is undecided.
      let destination: AdditionalDetailsStep | null;
      try {
        destination = await resolveDestination(missing);
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/kyc/evaluation',
          flow: FLOW,
          screen: SCREEN,
          action: 'read_kyc_gate',
          safePayload: { after_save: true },
        });
        setError(`Your address is saved. ${KYC_GATE_ERROR}`);
        haptics.error();
        return;
      }
      if (!destination) throw new Error('Additional details remain incomplete');
      routed.current = true;
      onComplete(destination);
    } catch (cause) {
      logApiError(cause, {
        api: saveSucceeded ? 'wealth/additional-details/recheck' : 'users/:id',
        flow: FLOW,
        screen: SCREEN,
        action: saveSucceeded ? 'recheck_after_save' : 'save_details',
        safePayload: {
          fields_count: Object.keys(data).length,
          save_succeeded: saveSucceeded,
        },
      });
      // A 400 means the server rejected the values themselves — retrying the
      // same input cannot help, so ask the user to correct them instead. The
      // backend's own message is never surfaced.
      const rejected =
        !saveSucceeded && cause instanceof ApiError && cause.status === 400;
      if (rejected) setTouched(true);
      setError(
        saveSucceeded
          ? "Your address is saved. We couldn't confirm the next step. Please retry."
          : rejected
            ? 'Some details could not be accepted. Check your entries and try again.'
            : errorCopy(cause, {
                api: 'users/:id',
                fallback: "We couldn't save your address. Please retry.",
              }),
      );
      haptics.error();
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    evaluation,
    onComplete,
    parts,
    pincode,
    profile,
    resolveDestination,
    setUser,
    update,
    user?.id,
    validationErrors,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);
  const submit = useCallback(async () => {
    try {
      await guardedSubmit();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: SCREEN,
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setError("We couldn't save your address. Please retry.");
      haptics.error();
      setSubmitting(false);
    }
  }, [guardedSubmit]);

  const runRetry = useCallback(async () => {
    setRetrying(true);
    // Re-arm the mount effect so a failed gate read is asked again rather than
    // staying stuck on the error state.
    setNextStepError(undefined);
    setNextStepErrorCause(undefined);
    routed.current = false;
    setGateAttempt((attempt) => attempt + 1);
    try {
      await refetchUnavailableQueries([profile, evaluation]);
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
        screen: SCREEN,
        action: 'retry',
        safePayload: { unexpected: true },
      });
      setRetrying(false);
    }
  }, [guardedRetry]);

  return {
    fieldErrors,
    shakeSignal,
    // Every setter below is `useCallback`ed on purpose. Returned as an inline
    // arrow it would be a new function on every render, which defeats the
    // field's memo and makes one keystroke re-render every field on the screen.
    houseNo: parts.houseNo,
    setHouseNo,
    addressLine1: parts.line1,
    setAddressLine1: setLine1,
    addressLine2: parts.line2,
    setAddressLine2: setLine2,
    blurAddress,
    addressError: visibleCombinedError,
    addressMaxLength: ADDRESS_MAX_LENGTH,
    pincode,
    setPincode: setPincodeValue,
    canSubmit,
    submit,
    error,
    loading: submitting,
    initialLoading:
      !userHydrated ||
      resolvingNextStep ||
      forwarding ||
      (Boolean(user?.id) &&
        ((profile.data === undefined && profile.isLoading) ||
          (evaluation.data === undefined && evaluation.isLoading) ||
          (evaluation.data === undefined &&
            !evaluationUnavailable &&
            !evaluation.isSuccess))),
    loadError:
      profileUnavailable || evaluationUnavailable
        ? "We couldn't load your KYC requirements."
        : classified.unsupported.length > 0
          ? 'Some required identity details need support before you can continue.'
          : nextStepError,
    loadErrorCause:
      (profileUnavailable ? profile.error : undefined) ??
      (evaluationUnavailable ? evaluation.error : undefined) ??
      nextStepErrorCause,
    blocked: classified.unsupported.length > 0,
    sessionMissing: userHydrated && !user?.id,
    retrying,
    retryLoad,
    openHelp: () => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED, {
        is_mcq: false,
      });
      openSupportEmail({ flow: FLOW, screen: SCREEN });
    },
  };
}
