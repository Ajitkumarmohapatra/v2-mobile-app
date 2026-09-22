import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useGetUserQuery } from '@/api/queries/user/useUsersQueries';
import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  IncomeSlab,
  OccupationType,
  PepDetails,
  SourceOfWealth,
  type UpdateUserDto,
} from '@/api/types/user.types';
import type { AdditionalDetailField } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { openSupportCall } from '@/lib/support';
import {
  INITIAL_ACCURACY_ACCEPTED,
  INITIAL_POLITICALLY_EXPOSED,
  canSubmitAdditionalDetails,
} from '@/lib/wealth/additional-details-declaration';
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

export type GenderChoice = 'male' | 'female' | 'other';
export type IncomeChoice = 'lt_5l' | '5_10l' | '10_25l' | 'gt_25l';
export type OccupationChoice = 'salaried' | 'business' | 'other';

const KYC_GATE_ERROR = "We couldn't check your KYC status. Please retry.";

const incomeMap: Record<IncomeChoice, IncomeSlab> = {
  lt_5l: IncomeSlab.UPTO_RS_5_LAKHS,
  '5_10l': IncomeSlab.RS_5_LAKHS_TO_RS_10_LAKHS,
  '10_25l': IncomeSlab.RS_10_LAKHS_TO_RS_25_LAKHS,
  gt_25l: IncomeSlab.ABOVE_RS_25_LAKHS,
};

const occupationMap: Record<OccupationChoice, OccupationType> = {
  salaried: OccupationType.PRIVATE_SECTOR,
  business: OccupationType.BUSINESS,
  other: OccupationType.OTHERS,
};

const wealthMap: Record<OccupationChoice, SourceOfWealth> = {
  salaried: SourceOfWealth.SALARY,
  business: SourceOfWealth.BUSINESS,
  other: SourceOfWealth.OTHERS,
};

const FIELD_TOKENS: Record<
  'gender' | 'income' | 'occupation',
  AdditionalDetailField[]
> = {
  gender: ['gender'],
  income: ['income_slab'],
  occupation: ['occupation_type', 'source_of_wealth'],
};

export function useAdditionalDetails(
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
  // Screens pass an inline arrow, so keeping `onComplete` out of the effect's
  // deps is what stops a re-render from tearing down an in-flight gate read.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });
  const submission = useDetailsSubmission(
    {
      screen: 'details_mcq',
      savedCopy: 'Your details are saved.',
      saveFailureCopy: "We couldn't save these details. Please retry.",
    },
    (destination) => {
      routed.current = true;
      onCompleteRef.current(destination);
    },
    resolveDestination,
  );
  const { setError, submit: saveDetails } = submission;

  const [gender, setGender] = useState<GenderChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.gender,
  );
  const [income, setIncome] = useState<IncomeChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.income,
  );
  const [occupation, setOccupation] = useState<OccupationChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.occupation,
  );
  const [accuracyAccepted, setAccuracyAccepted] = useState<boolean>(
    INITIAL_ACCURACY_ACCEPTED,
  );
  const [politicallyExposed, setPoliticallyExposed] = useState<boolean>(
    INITIAL_POLITICALLY_EXPOSED,
  );
  const [retrying, setRetrying] = useState(false);
  /** Reading the KYC gate for a user who owes no details on arrival. */
  const [nextStepError, setNextStepError] = useState<string>();
  // Structural sharing means a refetch of unchanged truth keeps the same object
  // identity, so the retry needs its own signal to re-run the gate read.
  const [gateAttempt, setGateAttempt] = useState(0);
  const [shakeSignal, setShakeSignal] = useState({
    gender: 0,
    income: 0,
    occupation: 0,
  });
  const [invalidField, setInvalidField] = useState<
    'gender' | 'income' | 'occupation'
  >();
  const profileUnavailable = isQueryUnavailable(profile);
  const evaluationUnavailable = isQueryUnavailable(evaluation);

  const classified = useMemo(
    () => classifyAdditionalDetailFields(evaluation.data?.missingFields ?? []),
    [evaluation.data?.missingFields],
  );

  const shows = useMemo(() => {
    const missing = new Set(classified.mcq);
    const needs = (tokens: AdditionalDetailField[]) =>
      tokens.some((token) => missing.has(token));
    return {
      gender: needs(FIELD_TOKENS.gender),
      income: needs(FIELD_TOKENS.income),
      occupation: needs(FIELD_TOKENS.occupation),
    };
  }, [classified.mcq]);

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);
  }, [profile.data, setUser]);

  // A fresh evaluation supersedes an earlier gate failure.
  const [evaluatedData, setEvaluatedData] = useState(evaluation.data);
  if (evaluation.data !== evaluatedData) {
    setEvaluatedData(evaluation.data);
    if (nextStepError) setNextStepError(undefined);
  }

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }
    // Something on this screen is still owed: stay and collect it. Anything
    // else — including an earlier screen the user has not finished — is a
    // destination, so the gate answer decides rather than this screen.
    if (resolveAdditionalDetailsStage(classified) === 'mcq') return;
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
          screen: 'details_mcq',
          action: 'read_kyc_gate',
          safePayload: {},
        });
        // Nothing was decided, so let a retry ask again rather than sending the
        // user to a screen picked without an answer.
        routed.current = false;
        setNextStepError(KYC_GATE_ERROR);
      });
  }, [classified, evaluation.data, gateAttempt, resolveDestination]);

  useEffect(() => {
    if (profile.error) {
      logApiError(profile.error, {
        api: 'users/:id',
        flow: FLOW,
        screen: 'details_mcq',
        action: 'load_profile',
        safePayload: { user_id_present: Boolean(user?.id) },
      });
    }
    if (evaluation.error) {
      logApiError(evaluation.error, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'details_mcq',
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
    resolveAdditionalDetailsStage(classified) !== 'mcq';

  const detailsComplete = Boolean(
    user?.id &&
    classified.mcq.length > 0 &&
    classified.address.length === 0 &&
    classified.personal.length === 0 &&
    classified.unsupported.length === 0 &&
    (!shows.gender || gender) &&
    (!shows.income || income) &&
    (!shows.occupation || occupation),
  );
  const canSubmit = canSubmitAdditionalDetails({
    accuracyAccepted,
    detailsComplete,
    submitting: submission.submitting,
  });

  const runSubmit = useCallback(async () => {
    const firstMissing = (['gender', 'income', 'occupation'] as const).find(
      (field) => shows[field] && !{ gender, income, occupation }[field],
    );
    if (firstMissing) {
      setInvalidField(firstMissing);
      setError('Select an option for each required detail.');
      setShakeSignal((current) => ({
        ...current,
        [firstMissing]: current[firstMissing] + 1,
      }));
      haptics.error();
      return;
    }
    if (!canSubmit || !userId) return;

    // One checkbox cannot separate "is a PEP" from "related to a PEP", so a
    // ticked box declares the stricter of the two.
    const data: UpdateUserDto = {
      pepDetails: politicallyExposed
        ? PepDetails.PEP_EXPOSED
        : PepDetails.NOT_APPLICABLE,
    };
    if (shows.gender && gender) data.gender = gender;
    if (shows.income && income) {
      data.incomeSlab = incomeMap[income];
      data.annualIncome = incomeMap[income];
    }
    if (shows.occupation && occupation) {
      data.occupationType = occupationMap[occupation];
      data.sourceOfWealth = wealthMap[occupation];
    }

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(data).length,
      is_mcq: true,
    });

    await saveDetails({
      userId,
      data,
      isScreenSatisfied: (missing) =>
        classifyAdditionalDetailFields(missing).mcq.length === 0,
    });
  }, [
    canSubmit,
    gender,
    income,
    occupation,
    politicallyExposed,
    saveDetails,
    setError,
    shows,
    userId,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);
  const submit = useCallback(async () => {
    try {
      await guardedSubmit();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: 'details_mcq',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setError("We couldn't save these details. Please retry.");
      haptics.error();
    }
  }, [guardedSubmit, setError]);

  const runRetry = useCallback(async () => {
    setRetrying(true);
    setError(undefined);
    // Re-arm the mount effect so a failed gate read is asked again rather than
    // staying stuck on the error state.
    setNextStepError(undefined);
    routed.current = false;
    setGateAttempt((attempt) => attempt + 1);
    try {
      await refetchUnavailableQueries([profile, evaluation]);
    } finally {
      setRetrying(false);
    }
  }, [evaluation, profile, setError]);

  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    try {
      await guardedRetry();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'details_mcq',
        action: 'retry',
        safePayload: { unexpected: true },
      });
      setRetrying(false);
    }
  }, [guardedRetry]);

  return {
    shows,
    shakeSignal,
    invalidField,
    gender,
    setGender: (value: GenderChoice | null) => {
      setError(undefined);
      if (invalidField === 'gender') setInvalidField(undefined);
      setGender(value);
    },
    income,
    setIncome: (value: IncomeChoice | null) => {
      setError(undefined);
      if (invalidField === 'income') setInvalidField(undefined);
      setIncome(value);
    },
    occupation,
    setOccupation: (value: OccupationChoice | null) => {
      setError(undefined);
      if (invalidField === 'occupation') setInvalidField(undefined);
      setOccupation(value);
    },
    accuracyAccepted,
    setAccuracyAccepted,
    politicallyExposed,
    setPoliticallyExposed,
    canSubmit,
    submit,
    error: submission.error,
    /** What Continue is waiting on right now, or `undefined` when idle. */
    progressLabel: submission.progressLabel,
    actionLabel: submission.action.label,
    actionDisabled: submission.action.disabled,
    // `!evaluation.data` deliberately excludes the settled-but-empty case: a
    // query that succeeded with no body would otherwise spin forever, since
    // it is neither loading nor an error. That case falls through to
    // `loadError` below instead.
    loading:
      !userHydrated ||
      forwarding ||
      (Boolean(user?.id) &&
        ((profile.data === undefined && profile.isLoading) ||
          (evaluation.data === undefined && evaluation.isLoading) ||
          (evaluation.data === undefined &&
            !evaluationUnavailable &&
            !evaluation.isSuccess))),
    actionLoading: submission.submitting,
    loadError:
      profileUnavailable ||
      evaluationUnavailable ||
      (evaluation.isSuccess && !evaluation.data)
        ? "We couldn't load your required details."
        : classified.unsupported.length > 0
          ? 'Some required identity details need support before you can continue.'
          : nextStepError,
    blocked: classified.unsupported.length > 0,
    sessionMissing: userHydrated && !user?.id,
    retrying,
    retry,
    openHelp: () => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED, {
        is_mcq: true,
      });
      openSupportCall({ flow: FLOW, screen: 'details_mcq' });
    },
  };
}
