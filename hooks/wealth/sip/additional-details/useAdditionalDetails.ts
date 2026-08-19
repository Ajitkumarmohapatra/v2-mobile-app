import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useGetUserQuery,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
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
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { openSupportEmail } from '@/lib/support';
import { stablePayloadKey } from '@/lib/utils/stable-payload-key';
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
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const resolveDestination = useAdditionalDetailsDestination();
  const routed = useRef(false);
  const savedPayloadKeyRef = useRef<string | null>(null);
  // Screens pass an inline arrow, so keeping `onComplete` out of the effect's
  // deps is what stops a re-render from tearing down an in-flight gate read.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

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
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  /** Reading the KYC gate for a user who owes no details on arrival. */
  const [resolvingNextStep, setResolvingNextStep] = useState(false);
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

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }
    // Something on this screen is still owed: stay and collect it. Anything
    // else — including an earlier screen the user has not finished — is a
    // destination, so the gate answer decides rather than this screen.
    if (resolveAdditionalDetailsStage(classified) === 'mcq') return;
    // Latched before the await so a re-render mid-read cannot start a second.
    routed.current = true;
    setResolvingNextStep(true);
    setNextStepError(undefined);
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
      })
      .finally(() => setResolvingNextStep(false));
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
    submitting,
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
    if (!canSubmit || !user?.id) return;
    setError(undefined);
    setSubmitting(true);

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
      // The save landed. A KYC gate that will not answer is a separate failure
      // from a rejected save, and must not be reported as one — the user's
      // answers are stored and only the next screen is undecided.
      let destination: AdditionalDetailsStep | null;
      try {
        destination = await resolveDestination(missing);
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/kyc/evaluation',
          flow: FLOW,
          screen: 'details_mcq',
          action: 'read_kyc_gate',
          safePayload: { after_save: true },
        });
        setError(`Your details are saved. ${KYC_GATE_ERROR}`);
        haptics.error();
        return;
      }
      if (!destination) {
        throw new Error('Additional details remain incomplete');
      }
      routed.current = true;
      onComplete(destination);
    } catch (cause) {
      logApiError(cause, {
        api: saveSucceeded ? 'wealth/additional-details/recheck' : 'users/:id',
        flow: FLOW,
        screen: 'details_mcq',
        action: saveSucceeded ? 'recheck_after_save' : 'save_details',
        safePayload: {
          fields_count: Object.keys(data).length,
          save_succeeded: saveSucceeded,
        },
      });
      setError(
        saveSucceeded
          ? "Your details are saved. We couldn't confirm the next step. Please retry."
          : errorCopy(cause, {
              api: 'users/:id',
              fallback: "We couldn't save these details. Please retry.",
            }),
      );
      haptics.error();
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    evaluation,
    gender,
    income,
    occupation,
    onComplete,
    politicallyExposed,
    profile,
    resolveDestination,
    setUser,
    shows,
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
        screen: 'details_mcq',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setError("We couldn't save these details. Please retry.");
      haptics.error();
      setSubmitting(false);
    }
  }, [guardedSubmit]);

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
  }, [evaluation, profile]);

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
    error,
    // `!evaluation.data` deliberately excludes the settled-but-empty case: a
    // query that succeeded with no body would otherwise spin forever, since
    // it is neither loading nor an error. That case falls through to
    // `loadError` below instead.
    loading:
      !userHydrated ||
      resolvingNextStep ||
      forwarding ||
      (Boolean(user?.id) &&
        ((profile.data === undefined && profile.isLoading) ||
          (evaluation.data === undefined && evaluation.isLoading) ||
          (evaluation.data === undefined &&
            !evaluationUnavailable &&
            !evaluation.isSuccess))),
    actionLoading: submitting,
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
      openSupportEmail({ flow: FLOW, screen: 'details_mcq' });
    },
  };
}
