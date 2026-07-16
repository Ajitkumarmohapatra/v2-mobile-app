import { useUpdateUserMutation } from '@/api/queries/user/useUsersQueries';
import { useWealthKycEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useEffect, useState } from 'react';

export function usePersonalDetails(onComplete: () => void) {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const [fatherName, setFatherName] = useState(user?.fatherName ?? '');
  const [address, setAddress] = useState(user?.addressLine1 ?? '');
  const [pincode, setPincode] = useState(user?.pincode ?? '');
  const [aadhaarLastFour, setAadhaarLastFour] = useState(
    user?.aadhaarLastFour ?? '',
  );
  const [error, setError] = useState<string>();
  const update = useUpdateUserMutation();
  const kyc = useWealthKycEvaluationQuery();
  const aadhaarRequired = kyc.data?.kycNeeded !== false;
  useEffect(() => {
    if (kyc.error)
      logApiError(kyc.error, {
        api: 'wealth/kyc/evaluation',
        flow: 'wealth_additional_details',
        screen: 'details_personal',
        action: 'load_requirements',
        safePayload: {},
      });
  }, [kyc.error]);
  const canSubmit = Boolean(
    user?.id &&
    fatherName.trim().length >= 2 &&
    address.trim().length >= 5 &&
    /^\d{6}$/.test(pincode) &&
    (!aadhaarRequired || /^\d{4}$/.test(aadhaarLastFour)),
  );
  async function submit() {
    if (!canSubmit || !user?.id) return;
    setError(undefined);
    try {
      const updated = await update.mutateAsync({
        id: user.id,
        data: {
          fatherName: fatherName.trim(),
          addressLine1: address.trim(),
          pincode,
          ...(aadhaarRequired ? { aadhaarLastFour } : {}),
        },
      });
      if (updated) setUser(updated);
      onComplete();
    } catch (cause) {
      logApiError(cause, {
        api: 'users/:id',
        flow: 'wealth_additional_details',
        screen: 'details_personal',
        action: 'update_profile',
        safePayload: { fields_count: 4 },
      });
      setError("We couldn't save your personal details. Please retry.");
    }
  }
  return {
    fatherName,
    setFatherName,
    address,
    setAddress,
    pincode,
    setPincode: (v: string) => setPincode(v.replace(/\D/g, '').slice(0, 6)),
    aadhaarLastFour,
    setAadhaarLastFour: (v: string) =>
      setAadhaarLastFour(v.replace(/\D/g, '').slice(0, 4)),
    canSubmit,
    submit,
    error,
    aadhaarRequired,
    loading: update.isPending,
    initialLoading: kyc.isLoading,
    loadError: kyc.isError,
    retryLoad: kyc.refetch,
  };
}
