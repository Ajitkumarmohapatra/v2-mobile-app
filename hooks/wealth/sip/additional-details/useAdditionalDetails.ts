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
import { useWealthKycSessionStore } from '@/store/wealth';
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

export type MaritalChoice = 'single' | 'married';

const FIELD_TOKENS: Record<
  'gender' | 'marital' | 'income' | 'occupation' | 'pep',
  AdditionalDetailField[]
> = {
  gender: ['gender'],
  marital: ['marital_status'],
  income: ['income_slab'],
  occupation: ['occupation_type', 'source_of_wealth'],
  pep: ['pep_details'],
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
  const [marital, setMarital] = useState<MaritalChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.maritalStatus,
  );
  const [income, setIncome] = useState<IncomeChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.income,
  );
  const [occupation, setOccupation] = useState<OccupationChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.occupation,
  );

  const accuracyAccepted = INITIAL_ACCURACY_ACCEPTED;
  const politicallyExposed = INITIAL_POLITICALLY_EXPOSED;
  const [retrying, setRetrying] = useState(false);

  const [nextStepError, setNextStepError] = useState<string>();

  const [gateAttempt, setGateAttempt] = useState(0);
  const [shakeSignal, setShakeSignal] = useState({
    gender: 0,
    marital: 0,
    income: 0,
    occupation: 0,
  });
  const [invalidField, setInvalidField] = useState<
    'gender' | 'marital' | 'income' | 'occupation'
  >();
  const profileUnavailable = isQueryUnavailable(profile);
  const evaluationUnavailable = isQueryUnavailable(evaluation);

  const kycMissingFields = useWealthKycSessionStore(
    (state) => state.session.missingFields,
  );
  const isPepRequiredByKyc =
    classifyAdditionalDetailFields(kycMissingFields).mcq.includes(
      'pep_details',
    ) && !profile.data?.pepDetails;
  const classified = useMemo(
    () =>
      classifyAdditionalDetailFields([
        ...(evaluation.data?.missingFields ?? []),
        ...(isPepRequiredByKyc ? ['pep_details'] : []),
      ]),
    [evaluation.data?.missingFields, isPepRequiredByKyc],
  );

  const shows = useMemo(() => {
    const missing = new Set(classified.mcq);
    const needs = (tokens: AdditionalDetailField[]) =>
      tokens.some((token) => missing.has(token));
    return {
      gender: needs(FIELD_TOKENS.gender),
      marital: needs(FIELD_TOKENS.marital),
      income: needs(FIELD_TOKENS.income),
      occupation: needs(FIELD_TOKENS.occupation),
      pep: needs(FIELD_TOKENS.pep),
    };
  }, [classified.mcq]);

  useEffect(() => {
    const current = profile.data;
    if (!current) return;
    setUser(current);
  }, [profile.data, setUser]);

  const [evaluatedData, setEvaluatedData] = useState(evaluation.data);
  if (evaluation.data !== evaluatedData) {
    setEvaluatedData(evaluation.data);
    if (nextStepError) setNextStepError(undefined);
  }

  useEffect(() => {
    if (!evaluation.data || routed.current || classified.unsupported.length) {
      return;
    }

    if (resolveAdditionalDetailsStage(classified) === 'mcq') return;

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

  const forwarding =
    Boolean(evaluation.data) &&
    classified.unsupported.length === 0 &&
    !nextStepError &&
    resolveAdditionalDetailsStage(classified) !== 'mcq';

  const detailsComplete = Boolean(
    user?.id &&
    classified.mcq.length > 0 &&
    classified.unsupported.length === 0 &&
    (!shows.gender || gender) &&
    (!shows.marital || marital) &&
    (!shows.income || income) &&
    (!shows.occupation || occupation),
  );
  const canSubmit = canSubmitAdditionalDetails({
    accuracyAccepted,
    detailsComplete,
    submitting: submission.submitting,
  });

  const runSubmit = useCallback(async () => {
    const firstMissing = (
      ['gender', 'marital', 'income', 'occupation'] as const
    ).find(
      (field) =>
        shows[field] && !{ gender, marital, income, occupation }[field],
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

    const profileUpdate: UpdateUserDto = {
      pepDetails: politicallyExposed
        ? PepDetails.PEP_EXPOSED
        : PepDetails.NOT_APPLICABLE,
    };
    if (shows.gender && gender) profileUpdate.gender = gender;
    if (shows.marital && marital) {
      profileUpdate.maritalStatus =
        marital === 'married' ? 'Married' : 'Single';
    }
    if (shows.income && income) {
      profileUpdate.incomeSlab = incomeMap[income];
      profileUpdate.annualIncome = incomeMap[income];
    }
    if (shows.occupation && occupation) {
      profileUpdate.occupationType = occupationMap[occupation];
      profileUpdate.sourceOfWealth = wealthMap[occupation];
    }

    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_SUBMIT, {
      fields_count: Object.keys(profileUpdate).length,
      is_mcq: true,
    });

    await saveDetails({
      userId,
      data: profileUpdate,
      isScreenSatisfied: (missing) =>
        classifyAdditionalDetailFields(missing).mcq.length === 0 &&
        (!shows.pep || Boolean(useUserStore.getState().user?.pepDetails)),
    });
  }, [
    canSubmit,
    gender,
    income,
    marital,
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
    marital,
    setMarital: (value: MaritalChoice | null) => {
      setError(undefined);
      if (invalidField === 'marital') setInvalidField(undefined);
      setMarital(value);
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
    canSubmit,
    submit,
    error: submission.error,

    progressLabel: submission.progressLabel,
    actionLabel: submission.action.label,
    actionDisabled: submission.action.disabled,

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
