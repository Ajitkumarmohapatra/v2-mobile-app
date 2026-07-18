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
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useEffect, useMemo, useState } from 'react';

export type DetailChoice = 'single' | 'married';
export type GenderChoice = 'male' | 'female' | 'other';
export type IncomeChoice = 'lt_5l' | '5_10l' | '10_25l' | 'gt_25l';
export type OccupationChoice = 'salaried' | 'business' | 'other';

/** All four SEBI income bands — one option per backend IncomeSlab value. */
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

function incomeChoiceFromSlab(
  slab: string | null | undefined,
): IncomeChoice | null {
  const match = (
    Object.entries(incomeMap) as [IncomeChoice, IncomeSlab][]
  ).find(([, value]) => value === slab);
  return match?.[0] ?? null;
}

/** Which MCQ fields this screen owns, and the backend tokens that gate each. */
const FIELD_TOKENS: Record<
  'maritalStatus' | 'gender' | 'income' | 'occupation',
  AdditionalDetailField[]
> = {
  maritalStatus: ['marital_status'],
  gender: ['gender'],
  income: ['income_slab'],
  // One occupation answer fills both occupationType and sourceOfWealth.
  occupation: ['occupation_type', 'source_of_wealth'],
};

export function useAdditionalDetails(onComplete: () => void) {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const profile = useGetUserQuery(user?.id);
  const evaluation = useAdditionalDetailsEvaluationQuery({
    enabled: Boolean(user?.id),
  });
  const update = useUpdateUserMutation();
  const [maritalStatus, setMaritalStatus] = useState<DetailChoice | null>(null);
  const [gender, setGender] = useState<GenderChoice | null>(null);
  const [income, setIncome] = useState<IncomeChoice | null>(null);
  const [occupation, setOccupation] = useState<OccupationChoice | null>(null);
  const [error, setError] = useState<string>();

  // Only ask for what the backend says is missing — never force re-entry of
  // fields already on file (e.g. gender captured during PAN).
  const missing = evaluation.data?.missingFields;
  const shows = useMemo(() => {
    // Until the evaluation resolves, show nothing (the screen renders a loader).
    const set = new Set(missing ?? []);
    const needs = (tokens: AdditionalDetailField[]) =>
      tokens.some((t) => set.has(t));
    return {
      maritalStatus: needs(FIELD_TOKENS.maritalStatus),
      gender: needs(FIELD_TOKENS.gender),
      income: needs(FIELD_TOKENS.income),
      occupation: needs(FIELD_TOKENS.occupation),
    };
  }, [missing]);

  // Prefill from the profile so a shown-but-already-known field is pre-selected.
  useEffect(() => {
    const p = profile.data;
    if (!p) return;
    setUser(p);
    setMaritalStatus(
      p.maritalStatus === 'Married'
        ? 'married'
        : p.maritalStatus
          ? 'single'
          : null,
    );
    setGender((p.gender?.toLowerCase() as GenderChoice) ?? null);
    setIncome(incomeChoiceFromSlab(p.incomeSlab));
  }, [profile.data, setUser]);

  useEffect(() => {
    if (profile.error)
      logApiError(profile.error, {
        api: 'users/:id',
        flow: 'wealth_additional_details',
        screen: 'details_mcq',
        action: 'load_profile',
        safePayload: { user_id_present: Boolean(user?.id) },
      });
    if (evaluation.error)
      logApiError(evaluation.error, {
        api: 'wealth/additional-details/evaluation',
        flow: 'wealth_additional_details',
        screen: 'details_mcq',
        action: 'load_requirements',
        safePayload: {},
      });
  }, [evaluation.error, profile.error, user?.id]);

  const canSubmit = Boolean(
    user?.id &&
    (!shows.maritalStatus || maritalStatus) &&
    (!shows.gender || gender) &&
    (!shows.income || income) &&
    (!shows.occupation || occupation),
  );

  async function submit() {
    if (!canSubmit || !user?.id) return;
    setError(undefined);

    // Send only the fields this screen was asked to collect.
    const data: UpdateUserDto = {};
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
    // PEP self-declaration always accompanies this SEBI step.
    data.pepDetails = PepDetails.NOT_APPLICABLE;

    try {
      const updated = await update.mutateAsync({ id: user.id, data });
      if (updated) setUser(updated);
      onComplete();
    } catch (cause) {
      logApiError(cause, {
        api: 'users/:id',
        flow: 'wealth_additional_details',
        screen: 'details_mcq',
        action: 'update_profile',
        safePayload: { fields_count: Object.keys(data).length },
      });
      setError("We couldn't save these details. Please retry.");
    }
  }

  const loadError = profile.isError || evaluation.isError;
  return {
    shows,
    maritalStatus,
    setMaritalStatus,
    gender,
    setGender,
    income,
    setIncome,
    occupation,
    setOccupation,
    canSubmit,
    submit,
    error,
    loading: profile.isLoading || evaluation.isLoading,
    actionLoading: update.isPending,
    loadError,
    retry: async () => {
      await Promise.all([profile.refetch(), evaluation.refetch()]);
    },
  };
}
