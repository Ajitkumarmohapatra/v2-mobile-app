import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useGetUserQuery } from '@/api/queries/user/useUsersQueries';
import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import type { UpdateUserDto } from '@/api/types/user.types';
import { useSubmitGuard } from '@/hooks/shared';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { openSupportCall } from '@/lib/support';
import { sanitizeName, sanitizeNameInput } from '@/lib/utils';
import {
  ADDRESS_MAX_LENGTH,
  combineAddressParts,
  getAddressPartsError,
  normalizeAddress,
  splitAddressParts,
  type AddressParts,
} from '@/lib/utils/address';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
  type AdditionalDetailsStep,
} from '@/lib/wealth/additional-details-flow';
import { useUserStore } from '@/store/user';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAdditionalDetailsDestination } from './useAdditionalDetailsDestination';
import { useDetailsSubmission } from './useDetailsSubmission';

const FLOW = 'wealth_additional_details';

const KYC_GATE_ERROR = "We couldn't check your KYC status. Please retry.";

const PERSONAL_FIELDS = [
  'fatherName',
  'spouseName',
  'aadhaarLastFour',
  'houseNo',
  'line1',
  'line2',
  'pincode',
] as const;

type PersonalField = (typeof PERSONAL_FIELDS)[number];

type FieldFlags = Record<PersonalField, boolean> & { address: boolean };
type FieldMessages = Partial<Record<PersonalField, string>>;
type FieldSignals = Record<PersonalField, number>;

const NO_SIGNALS: FieldSignals = {
  fatherName: 0,
  spouseName: 0,
  aadhaarLastFour: 0,
  houseNo: 0,
  line1: 0,
  line2: 0,
  pincode: 0,
};

function isUsableName(value: string): boolean {
  return value.trim().length >= 2;
}

export function usePersonalDetails(
  onComplete: (destination: AdditionalDetailsStep) => void,
) {
  const user = useUserStore((state) => state.user);
  const userId = user?.id;
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const resolveDestination = useAdditionalDetailsDestination();
  const routed = useRef(false);
  const seeded = useRef(false);

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });
  const submission = useDetailsSubmission(
    {
      screen: 'details_personal',
      savedCopy: 'Your details are saved.',
      saveFailureCopy: "We couldn't save your personal details. Please retry.",
    },
    (destination) => {
      routed.current = true;
      onCompleteRef.current(destination);
    },
    resolveDestination,
  );
  const { setError, submit: saveDetails } = submission;

  const [fatherName, setFatherName] = useState(() =>
    sanitizeNameInput(user?.fatherName ?? ''),
  );
  const [spouseName, setSpouseName] = useState(() =>
    sanitizeNameInput(user?.spouseName ?? ''),
  );
  const [aadhaarLastFour, setAadhaarLastFour] = useState(
    user?.aadhaarLastFour ?? '',
  );

  const [addressParts, setAddressParts] = useState<AddressParts>(() =>
    splitAddressParts(user?.addressLine1 ?? ''),
  );
  const [pincode, setPincode] = useState(user?.pincode ?? '');
  const [isAddressTouched, setIsAddressTouched] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const [nextStepError, setNextStepError] = useState<string>();
  const [nextStepErrorCause, setNextStepErrorCause] = useState<unknown>();

  const [gateAttempt, setGateAttempt] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldMessages>({});
  const [shakeSignal, setShakeSignal] = useState<FieldSignals>(NO_SIGNALS);
  const profileUnavailable = isQueryUnavailable(profile);
  const evaluationUnavailable = isQueryUnavailable(evaluation);

  const classified = useMemo(
    () => classifyAdditionalDetailFields(evaluation.data?.missingFields ?? []),
    [evaluation.data?.missingFields],
  );

  const shows: FieldFlags = useMemo(() => {
    const missing = new Set(classified.personal);
    const fatherRequested = missing.has('father_name');
    const spouseRequested = missing.has('spouse_name');
    const addressRequested = missing.has('address');
    return {
      fatherName: fatherRequested,
      spouseName: spouseRequested && !fatherRequested,
      aadhaarLastFour: missing.has('aadhaar_number'),

      address: addressRequested,
      houseNo: addressRequested,
      line1: addressRequested,
      line2: addressRequested,
      pincode: addressRequested,
    };
  }, [classified.personal]);

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);

    if (seeded.current) return;
    seeded.current = true;
    setFatherName(sanitizeNameInput(current.fatherName ?? ''));
    setSpouseName(sanitizeNameInput(current.spouseName ?? ''));
    setAadhaarLastFour(current.aadhaarLastFour ?? '');
    setAddressParts(splitAddressParts(current.addressLine1 ?? ''));
    setPincode(current.pincode ?? '');
  }, [profile.data, setUser]);

  const [evaluatedData, setEvaluatedData] = useState(evaluation.data);
  if (evaluation.data !== evaluatedData) {
    setEvaluatedData(evaluation.data);
    if (nextStepError) {
      setNextStepError(undefined);
      setNextStepErrorCause(undefined);
    }
  }

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }

    if (resolveAdditionalDetailsStage(classified) === 'personal') return;

    routed.current = true;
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
          screen: 'details_personal',
          action: 'read_kyc_gate',
          safePayload: {},
        });

        routed.current = false;
        setNextStepError(KYC_GATE_ERROR);
        setNextStepErrorCause(cause);
      });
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

  const forwarding =
    Boolean(evaluation.data) &&
    classified.unsupported.length === 0 &&
    !nextStepError &&
    resolveAdditionalDetailsStage(classified) !== 'personal';

  const addressValidationError = getAddressPartsError(addressParts);
  const visibleAddressError = isAddressTouched
    ? (addressValidationError ?? undefined)
    : undefined;

  let addressLine1Error: string | undefined;
  if (shows.address) {
    addressLine1Error = addressParts.line1.trim()
      ? (addressValidationError ?? undefined)
      : 'Enter address line 1';
  }

  const validationErrors: FieldMessages = useMemo(
    () => ({
      fatherName:
        shows.fatherName && !isUsableName(fatherName)
          ? "Enter your father's name"
          : undefined,
      spouseName:
        shows.spouseName && !isUsableName(spouseName)
          ? "Enter your spouse's name"
          : undefined,
      aadhaarLastFour:
        shows.aadhaarLastFour && !/^\d{4}$/.test(aadhaarLastFour)
          ? 'Enter the last 4 digits of Aadhaar'
          : undefined,
      houseNo:
        shows.address && !addressParts.houseNo.trim()
          ? 'Enter your house or flat number'
          : undefined,
      line1: addressLine1Error,
      line2: undefined,
      pincode:
        shows.address && !/^\d{6}$/.test(pincode)
          ? 'Enter a valid 6-digit pin code'
          : undefined,
    }),
    [
      aadhaarLastFour,
      addressLine1Error,
      fatherName,
      addressParts,
      pincode,
      shows,
      spouseName,
    ],
  );

  const canSubmit = Boolean(
    user?.id &&
    classified.personal.length > 0 &&
    classified.unsupported.length === 0 &&
    !PERSONAL_FIELDS.some((field) => validationErrors[field]) &&
    !submission.submitting,
  );

  const clearFieldError = useCallback((field: PersonalField) => {
    setFieldErrors((current) =>
      current[field] === undefined
        ? current
        : { ...current, [field]: undefined },
    );
  }, []);

  const changeFatherName = useCallback(
    (value: string) => {
      clearFieldError('fatherName');
      setFatherName(value);
    },
    [clearFieldError],
  );

  const changeSpouseName = useCallback(
    (value: string) => {
      clearFieldError('spouseName');
      setSpouseName(value);
    },
    [clearFieldError],
  );

  const changeAddressPart = useCallback(
    (field: 'houseNo' | 'line1' | 'line2', value: string) => {
      clearFieldError(field);
      setAddressParts((current) => ({ ...current, [field]: value }));
    },
    [clearFieldError],
  );

  const setHouseNo = useCallback(
    (value: string) => changeAddressPart('houseNo', value),
    [changeAddressPart],
  );
  const setAddressLine1 = useCallback(
    (value: string) => changeAddressPart('line1', value),
    [changeAddressPart],
  );
  const setAddressLine2 = useCallback(
    (value: string) => changeAddressPart('line2', value),
    [changeAddressPart],
  );
  const changePincode = useCallback(
    (value: string) => {
      clearFieldError('pincode');
      setPincode(value);
    },
    [clearFieldError],
  );
  const blurAddress = useCallback(() => setIsAddressTouched(true), []);

  const changeAadhaarLastFour = useCallback(
    (value: string) => {
      clearFieldError('aadhaarLastFour');
      setAadhaarLastFour(value);
    },
    [clearFieldError],
  );

  const runSubmit = useCallback(async () => {
    setFieldErrors(validationErrors);
    const firstInvalid = PERSONAL_FIELDS.find((field) =>
      Boolean(validationErrors[field]),
    );
    if (firstInvalid) {
      setIsAddressTouched(true);
      setShakeSignal((current) => ({
        ...current,
        [firstInvalid]: current[firstInvalid] + 1,
      }));
      haptics.error();
      return;
    }
    if (!canSubmit || !userId) return;
    const profileUpdate: UpdateUserDto = {};
    if (shows.fatherName) profileUpdate.fatherName = sanitizeName(fatherName);
    if (shows.spouseName) profileUpdate.spouseName = sanitizeName(spouseName);
    if (shows.aadhaarLastFour) profileUpdate.aadhaarLastFour = aadhaarLastFour;
    if (shows.address) {
      profileUpdate.addressLine1 = normalizeAddress(
        combineAddressParts(addressParts),
      );
      profileUpdate.pincode = pincode;
    }

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(profileUpdate).length,
      is_mcq: false,
    });

    await saveDetails({
      userId,
      data: profileUpdate,
      isScreenSatisfied: (missing) =>
        classifyAdditionalDetailFields(missing).personal.length === 0,
      onRejected: () => setIsAddressTouched(true),
    });
  }, [
    aadhaarLastFour,
    canSubmit,
    fatherName,
    addressParts,
    pincode,
    saveDetails,
    shows,
    spouseName,
    userId,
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
        screen: 'details_personal',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setError("We couldn't save your personal details. Please retry.");
      haptics.error();
    }
  }, [guardedSubmit, setError]);

  const runRetry = useCallback(async () => {
    setRetrying(true);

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
    setFatherName: changeFatherName,
    spouseName,
    setSpouseName: changeSpouseName,
    aadhaarLastFour,
    setAadhaarLastFour: changeAadhaarLastFour,
    houseNo: addressParts.houseNo,
    setHouseNo,
    addressLine1: addressParts.line1,
    setAddressLine1,
    addressLine2: addressParts.line2,
    setAddressLine2,
    blurAddress,
    addressError: visibleAddressError,
    addressMaxLength: ADDRESS_MAX_LENGTH,
    pincode,
    setPincode: changePincode,
    canSubmit,
    submit,
    error: submission.error,
    loading: submission.submitting,

    progressLabel: submission.progressLabel,
    actionLabel: submission.action.label,
    actionDisabled: submission.action.disabled,
    initialLoading:
      !userHydrated ||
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
      openSupportCall({ flow: FLOW, screen: 'details_personal' });
    },
  };
}
