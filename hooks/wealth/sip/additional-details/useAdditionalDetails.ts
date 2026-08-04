import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
import { logApiError } from '@/lib/observability';
import { openSupportEmail } from '@/lib/support';
import {
  INITIAL_PEP_DECLARATION_ACCEPTED,
  canSubmitAdditionalDetails,
} from '@/lib/wealth/additional-details-declaration';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { INITIAL_ADDITIONAL_DETAILS_SELECTIONS } from '@/lib/wealth/additional-details-selections';
import { useUserStore } from '@/store/user';

const FLOW = 'wealth_additional_details';

export type DetailChoice = 'single' | 'married';
export type GenderChoice = 'male' | 'female' | 'other';
export type IncomeChoice = 'lt_5l' | '5_10l' | '10_25l' | 'gt_25l';
export type OccupationChoice = 'salaried' | 'business' | 'other';
export type AdditionalDetailsDestination = 'personal' | 'kyc';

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
  'maritalStatus' | 'gender' | 'income' | 'occupation',
  AdditionalDetailField[]
> = {
  maritalStatus: ['marital_status'],
  gender: ['gender'],
  income: ['income_slab'],
  occupation: ['occupation_type', 'source_of_wealth'],
};

function destinationForFields(fields: readonly string[]) {
  const classified = classifyAdditionalDetailFields(fields);
  const stage = resolveAdditionalDetailsStage(classified);
  if (stage === 'personal') return 'personal' as const;
  if (stage === 'kyc') return 'kyc' as const;
  return null;
}

export function useAdditionalDetails(
  onComplete: (destination: AdditionalDetailsDestination) => void,
) {
  const user = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: userHydrated && Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const routed = useRef(false);

  const [maritalStatus, setMaritalStatus] = useState<DetailChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.maritalStatus,
  );
  const [gender, setGender] = useState<GenderChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.gender,
  );
  const [income, setIncome] = useState<IncomeChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.income,
  );
  const [occupation, setOccupation] = useState<OccupationChoice | null>(
    INITIAL_ADDITIONAL_DETAILS_SELECTIONS.occupation,
  );
  const [pepDeclarationAccepted, setPepDeclarationAccepted] = useState(
    INITIAL_PEP_DECLARATION_ACCEPTED,
  );
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [shakeSignal, setShakeSignal] = useState({
    maritalStatus: 0,
    gender: 0,
    income: 0,
    occupation: 0,
  });
  const [invalidField, setInvalidField] = useState<
    'maritalStatus' | 'gender' | 'income' | 'occupation'
  >();

  const classified = useMemo(
    () => classifyAdditionalDetailFields(evaluation.data?.missingFields ?? []),
    [evaluation.data?.missingFields],
  );

  const shows = useMemo(() => {
    const missing = new Set(classified.mcq);
    const needs = (tokens: AdditionalDetailField[]) =>
      tokens.some((token) => missing.has(token));
    return {
      maritalStatus: needs(FIELD_TOKENS.maritalStatus),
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
    const destination = destinationForFields(evaluation.data.missingFields);
    if (!destination || classified.mcq.length > 0) return;
    routed.current = true;
    onComplete(destination);
  }, [classified, evaluation.data, onComplete]);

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

  const detailsComplete = Boolean(
    user?.id &&
    classified.mcq.length > 0 &&
    classified.unsupported.length === 0 &&
    (!shows.maritalStatus || maritalStatus) &&
    (!shows.gender || gender) &&
    (!shows.income || income) &&
    (!shows.occupation || occupation),
  );
  const canSubmit = canSubmitAdditionalDetails({
    declarationAccepted: pepDeclarationAccepted,
    detailsComplete,
    submitting,
  });

  const runSubmit = useCallback(async () => {
    const firstMissing = (
      ['maritalStatus', 'gender', 'income', 'occupation'] as const
    ).find(
      (field) =>
        shows[field] && !{ maritalStatus, gender, income, occupation }[field],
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

    const data: UpdateUserDto = { pepDetails: PepDetails.NOT_APPLICABLE };
    if (shows.maritalStatus && maritalStatus) {
      data.maritalStatus = maritalStatus === 'married' ? 'Married' : 'Single';
    }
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

    try {
      await update.mutateAsync({ id: user.id, data });
      const [refreshedProfile, refreshedEvaluation] = await Promise.all([
        profile.refetch({ throwOnError: true }),
        evaluation.refetch({ throwOnError: true }),
      ]);
      if (refreshedProfile.data) setUser(refreshedProfile.data);
      const missing = refreshedEvaluation.data?.missingFields;
      if (!missing) throw new Error('Additional-details truth was unavailable');
      const destination = destinationForFields(missing);
      if (!destination) {
        throw new Error('Additional details remain incomplete');
      }
      routed.current = true;
      onComplete(destination);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/additional-details',
        flow: FLOW,
        screen: 'details_mcq',
        action: 'save_and_recheck',
        safePayload: { fields_count: Object.keys(data).length },
      });
      setError(
        errorCopy(cause, {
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
    maritalStatus,
    occupation,
    onComplete,
    profile,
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
    maritalStatus,
    setMaritalStatus: (value: DetailChoice | null) => {
      setError(undefined);
      if (invalidField === 'maritalStatus') setInvalidField(undefined);
      setMaritalStatus(value);
    },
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
    pepDeclarationAccepted,
    setPepDeclarationAccepted,
    canSubmit,
    submit,
    error,
    // `!evaluation.data` deliberately excludes the settled-but-empty case: a
    // query that succeeded with no body would otherwise spin forever, since
    // it is neither loading nor an error. That case falls through to
    // `loadError` below instead.
    loading:
      !userHydrated ||
      (Boolean(user?.id) &&
        (profile.isLoading ||
          evaluation.isLoading ||
          (!evaluation.data && !evaluation.isError && !evaluation.isSuccess))),
    actionLoading: submitting,
    loadError:
      profile.isError ||
      evaluation.isError ||
      (evaluation.isSuccess && !evaluation.data)
        ? "We couldn't load your required details."
        : classified.unsupported.length > 0
          ? 'Some required identity details need support before you can continue.'
          : undefined,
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
