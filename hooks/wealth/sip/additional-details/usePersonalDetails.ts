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
import {
  displayDateToIso,
  getInvestmentAgeError,
  isCompleteDisplayDate,
  normalizeIsoDate,
  sanitizeName,
  sanitizeNameInput,
  toIsoDate,
} from '@/lib/utils';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
  type AdditionalDetailsStep,
} from '@/lib/wealth/additional-details-flow';
import { INITIAL_ADDITIONAL_DETAILS_SELECTIONS } from '@/lib/wealth/additional-details-selections';
import { useUserStore } from '@/store/user';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAdditionalDetailsDestination } from './useAdditionalDetailsDestination';
import { useDetailsSubmission } from './useDetailsSubmission';

const FLOW = 'wealth_additional_details';

const KYC_GATE_ERROR = "We couldn't check your KYC status. Please retry.";

/** Every field this screen can be asked for, in the order it renders. */
const PERSONAL_FIELDS = [
  'dateOfBirth',
  'maritalStatus',
  'fatherName',
  'motherName',
  'spouseName',
  'aadhaarLastFour',
] as const;

type PersonalField = (typeof PERSONAL_FIELDS)[number];

type FieldFlags = Record<PersonalField, boolean>;
type FieldMessages = Partial<Record<PersonalField, string>>;
type FieldSignals = Record<PersonalField, number>;

const NO_SIGNALS: FieldSignals = {
  dateOfBirth: 0,
  maritalStatus: 0,
  fatherName: 0,
  motherName: 0,
  spouseName: 0,
  aadhaarLastFour: 0,
};

/** The only two values `UpdateUserDto.maritalStatus` accepts. */
export type MaritalChoice = 'single' | 'married';

/** A name the KYC provider will accept — two real characters, not a space. */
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
  // Screens pass an inline arrow, so keeping `onComplete` out of the effect's
  // deps is what stops a re-render from tearing down an in-flight gate read.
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

  const [dobIso, setDobIso] = useState<string | null>(() =>
    normalizeIsoDate(user?.dateOfBirth),
  );
  const [typedDobError, setTypedDobError] = useState<string>();
  // Prefilled names come from KYC/CAS and can predate these rules, so they are
  // sanitised on the way in too — otherwise a stored name with unsupported
  // characters would sit in the field silently blocking submission.
  const [fatherName, setFatherName] = useState(() =>
    sanitizeNameInput(user?.fatherName ?? ''),
  );
  const [motherName, setMotherName] = useState(() =>
    sanitizeNameInput(user?.motherName ?? ''),
  );
  const [spouseName, setSpouseName] = useState(() =>
    sanitizeNameInput(user?.spouseName ?? ''),
  );
  const [maritalStatus, setMaritalStatus] = useState<MaritalChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.maritalStatus,
  );
  const [aadhaarLastFour, setAadhaarLastFour] = useState(
    user?.aadhaarLastFour ?? '',
  );
  const [retrying, setRetrying] = useState(false);
  /** Reading the KYC gate for a user who owes no personal details on arrival. */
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

  /**
   * One flag per rendered field, each driven by its own requirement. Grouping
   * several requirements behind one flag is what let a request for a spouse's
   * name render a father's-name input — a field the user could fill without
   * ever satisfying what the backend asked for.
   *
   * Father and spouse are the one exception, because the backend does not name
   * them independently. `evaluateAdditionalDetails` pushes *both* tokens when
   * neither name is on file, and clears both as soon as either one is:
   *
   *   if (!hasFather && !hasSpouse) missingFields.push(FATHER_NAME, SPOUSE_NAME)
   *
   * So the pair means "either", not "both" — same rule the FP KYC service
   * applies (`PARENTAL_NAME_REQUIREMENT = 'either'`). Rendering both as
   * separately-required inputs made users type two names to satisfy one
   * requirement. Ask for the father's name, as V1 does; the spouse input only
   * appears when the backend asks for it *alone*, which is the only case where
   * a father's name cannot settle it.
   */
  const shows: FieldFlags = useMemo(() => {
    const missing = new Set(classified.personal);
    const fatherRequested = missing.has('father_name');
    const spouseRequested = missing.has('spouse_name');
    return {
      dateOfBirth: missing.has('date_of_birth'),
      maritalStatus: missing.has('marital_status'),
      fatherName: fatherRequested,
      motherName: missing.has('mother_name'),
      spouseName: spouseRequested && !fatherRequested,
      aadhaarLastFour: missing.has('aadhaar_number'),
    };
  }, [classified.personal]);

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);
    // Seed the form once. A later refetch (retry, refocus, post-submit) must
    // not overwrite what the user is part-way through typing.
    if (seeded.current) return;
    seeded.current = true;
    setDobIso(normalizeIsoDate(current.dateOfBirth));
    setFatherName(sanitizeNameInput(current.fatherName ?? ''));
    setMotherName(sanitizeNameInput(current.motherName ?? ''));
    setSpouseName(sanitizeNameInput(current.spouseName ?? ''));
    setAadhaarLastFour(current.aadhaarLastFour ?? '');
  }, [profile.data, setUser]);

  // A fresh evaluation supersedes an earlier gate failure.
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
    // Something on this screen is still owed: stay and collect it.
    if (resolveAdditionalDetailsStage(classified) === 'personal') return;
    // Latched before the await so a re-render mid-read cannot start a second.
    // `forwarding` below holds the skeleton for as long as this is in flight.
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
        // Nothing was decided, so let a retry ask again rather than sending the
        // user to a screen picked without an answer.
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
    resolveAdditionalDetailsStage(classified) !== 'personal';

  const dobError = shows.dateOfBirth
    ? !dobIso
      ? 'Enter your date of birth'
      : getInvestmentAgeError(dobIso)
    : undefined;

  /** Every reason the form cannot be submitted, in the order fields render. */
  const validationErrors: FieldMessages = useMemo(
    () => ({
      dateOfBirth: shows.dateOfBirth ? (typedDobError ?? dobError) : undefined,
      maritalStatus:
        shows.maritalStatus && !maritalStatus
          ? 'Select your marital status'
          : undefined,
      fatherName:
        shows.fatherName && !isUsableName(fatherName)
          ? "Enter your father's name"
          : undefined,
      motherName:
        shows.motherName && !isUsableName(motherName)
          ? "Enter your mother's name"
          : undefined,
      spouseName:
        shows.spouseName && !isUsableName(spouseName)
          ? "Enter your spouse's name"
          : undefined,
      aadhaarLastFour:
        shows.aadhaarLastFour && !/^\d{4}$/.test(aadhaarLastFour)
          ? 'Enter the last 4 digits of Aadhaar'
          : undefined,
    }),
    [
      aadhaarLastFour,
      dobError,
      fatherName,
      maritalStatus,
      motherName,
      shows,
      spouseName,
      typedDobError,
    ],
  );

  const canSubmit = Boolean(
    user?.id &&
    classified.personal.length > 0 &&
    classified.address.length === 0 &&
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

  /**
   * Names go to the RTA as letters and spaces, which the `kycName` variant
   * enforces per keystroke. Title-casing is *not* done here: it collapses
   * whitespace, so running it on every keystroke changed the value's length
   * mid-word and sent the caret to the end of the field. The variant applies it
   * on blur, and `sanitizeName` applies it again on the way to the payload.
   */
  const changeFatherName = useCallback(
    (value: string) => {
      clearFieldError('fatherName');
      setFatherName(value);
    },
    [clearFieldError],
  );

  const changeMotherName = useCallback(
    (value: string) => {
      clearFieldError('motherName');
      setMotherName(value);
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

  const changeMaritalStatus = useCallback(
    (value: MaritalChoice) => {
      clearFieldError('maritalStatus');
      setMaritalStatus(value);
    },
    [clearFieldError],
  );

  const changeAadhaarLastFour = useCallback(
    (value: string) => {
      clearFieldError('aadhaarLastFour');
      setAadhaarLastFour(value);
    },
    [clearFieldError],
  );

  const changeDob = useCallback(
    (date: Date | null, formattedValue: string) => {
      clearFieldError('dateOfBirth');
      // While the user is still typing there is nothing to complain about; an
      // unparseable date only becomes an error once all six digits are in.
      const complete = isCompleteDisplayDate(formattedValue);
      const typedIso = complete ? displayDateToIso(formattedValue) : null;
      setTypedDobError(
        date || !complete
          ? undefined
          : typedIso
            ? getInvestmentAgeError(typedIso)
            : 'Enter a valid date of birth',
      );
      setDobIso(date ? toIsoDate(date) : null);
    },
    [clearFieldError],
  );

  const runSubmit = useCallback(async () => {
    setFieldErrors(validationErrors);
    const firstInvalid = PERSONAL_FIELDS.find((field) =>
      Boolean(validationErrors[field]),
    );
    if (firstInvalid) {
      setShakeSignal((current) => ({
        ...current,
        [firstInvalid]: current[firstInvalid] + 1,
      }));
      haptics.error();
      return;
    }
    if (!canSubmit || !userId) return;
    const data: UpdateUserDto = {};
    if (shows.dateOfBirth && dobIso) data.dateOfBirth = dobIso;
    if (shows.fatherName) data.fatherName = sanitizeName(fatherName);
    if (shows.motherName) data.motherName = sanitizeName(motherName);
    if (shows.spouseName) data.spouseName = sanitizeName(spouseName);
    if (shows.maritalStatus && maritalStatus) {
      data.maritalStatus = maritalStatus === 'married' ? 'Married' : 'Single';
    }
    if (shows.aadhaarLastFour) data.aadhaarLastFour = aadhaarLastFour;

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(data).length,
      is_mcq: false,
    });

    // The API does not identify which field it rejected, so a rejection keeps
    // the inline error and semantic feedback without shaking an arbitrary one.
    await saveDetails({
      userId,
      data,
      isScreenSatisfied: (missing) =>
        classifyAdditionalDetailFields(missing).personal.length === 0,
    });
  }, [
    aadhaarLastFour,
    canSubmit,
    dobIso,
    fatherName,
    maritalStatus,
    motherName,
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
    /** ISO, for `DateInput`'s uncontrolled seed. */
    dateOfBirth: dobIso,
    setDateOfBirth: changeDob,
    dateOfBirthRangeError: typedDobError,
    // Every setter below is `useCallback`ed on purpose. Returned as an inline
    // arrow it would be a new function on every render, which defeats the
    // field's memo and makes one keystroke re-render all seven fields on this
    // screen — the date picker among them.
    fatherName,
    setFatherName: changeFatherName,
    motherName,
    setMotherName: changeMotherName,
    spouseName,
    setSpouseName: changeSpouseName,
    maritalStatus,
    setMaritalStatus: changeMaritalStatus,
    aadhaarLastFour,
    setAadhaarLastFour: changeAadhaarLastFour,
    canSubmit,
    submit,
    error: submission.error,
    loading: submission.submitting,
    /** What Continue is waiting on right now, or `undefined` when idle. */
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
        : classified.address.length > 0
          ? 'Complete the previous details step before continuing.'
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
