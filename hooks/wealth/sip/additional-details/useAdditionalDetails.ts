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
} from '@/api/types/user.types';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useEffect, useState } from 'react';

export type DetailChoice = 'single' | 'married';
export type GenderChoice = 'male' | 'female' | 'other';
export type IncomeChoice = 'lt_1l' | '1_10l' | 'gt_10l';
export type OccupationChoice = 'salaried' | 'business' | 'other';

const incomeMap = {
  lt_1l: IncomeSlab.UPTO_RS_5_LAKHS,
  '1_10l': IncomeSlab.RS_5_LAKHS_TO_RS_10_LAKHS,
  gt_10l: IncomeSlab.ABOVE_RS_25_LAKHS,
} as const;
const occupationMap = {
  salaried: OccupationType.PRIVATE_SECTOR,
  business: OccupationType.BUSINESS,
  other: OccupationType.OTHERS,
} as const;
const wealthMap = {
  salaried: SourceOfWealth.SALARY,
  business: SourceOfWealth.BUSINESS,
  other: SourceOfWealth.OTHERS,
} as const;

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
    maritalStatus && gender && income && occupation && user?.id,
  );
  async function submit() {
    if (
      !canSubmit ||
      !user?.id ||
      !maritalStatus ||
      !gender ||
      !income ||
      !occupation
    )
      return;
    setError(undefined);
    try {
      const updated = await update.mutateAsync({
        id: user.id,
        data: {
          maritalStatus: maritalStatus === 'married' ? 'Married' : 'Single',
          gender,
          incomeSlab: incomeMap[income],
          annualIncome: incomeMap[income],
          occupationType: occupationMap[occupation],
          sourceOfWealth: wealthMap[occupation],
          pepDetails: PepDetails.NOT_APPLICABLE,
        },
      });
      if (updated) setUser(updated);
      onComplete();
    } catch (cause) {
      logApiError(cause, {
        api: 'users/:id',
        flow: 'wealth_additional_details',
        screen: 'details_mcq',
        action: 'update_profile',
        safePayload: { fields_count: 7 },
      });
      setError("We couldn't save these details. Please retry.");
    }
  }
  const loadError = profile.isError || evaluation.isError;
  return {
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
