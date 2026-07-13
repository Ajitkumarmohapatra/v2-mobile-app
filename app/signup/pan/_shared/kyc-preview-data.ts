import { useAuthStore } from '@/store/auth';
import { useSignupDraftStore } from '@/store/onboarding';
import { useMemo } from 'react';

export function maskPan(value: string): string {
  const pan = value.trim().toUpperCase();
  if (pan.length < 10) return pan;
  return `${pan.slice(0, 4)}*****${pan.slice(-3)}`;
}

export function maskPhoneForKyc(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '').slice(-10);
  if (digits.length < 5) return '+91 *****';
  return `+91 ${digits.slice(0, 5)}*****`;
}

export function formatDobDisplay(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function useKycPreviewData() {
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const userPhone = useAuthStore(
    (s) => s.user?.phone ?? s.otpRequest.identifier,
  );

  return useMemo(
    () => ({
      name: panDraft?.fullName?.trim() || 'Rishabh Roy',
      pan: maskPan(panDraft?.pan ?? 'ABCD1234F'),
      dob: formatDobDisplay(panDraft?.dob),
      phone: maskPhoneForKyc(userPhone),
    }),
    [panDraft?.dob, panDraft?.fullName, panDraft?.pan, userPhone],
  );
}
