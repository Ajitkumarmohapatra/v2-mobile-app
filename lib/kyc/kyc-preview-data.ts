import { normalizeIsoDate, parseIsoDate } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useSignupDraftStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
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
  // Parsed as a local date, not `new Date(iso)`: that reads a bare `YYYY-MM-DD`
  // as UTC midnight, which renders the previous day anywhere west of Greenwich.
  const date = parseIsoDate(normalizeIsoDate(iso) ?? '');
  if (!date) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function useKycPreviewData() {
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const profile = useUserStore((s) => s.user);
  const userPhone = useAuthStore(
    (s) => s.user?.phone ?? s.otpRequest.identifier,
  );

  return useMemo(
    () => ({
      name:
        panDraft?.fullName?.trim() ||
        [profile?.firstName, profile?.middleName, profile?.lastName]
          .filter(Boolean)
          .join(' ') ||
        '—',
      pan: maskPan(panDraft?.pan || profile?.panNumber || ''),
      dob: formatDobDisplay(panDraft?.dob || profile?.dateOfBirth),
      phone: maskPhoneForKyc(userPhone),
    }),
    [
      panDraft?.dob,
      panDraft?.fullName,
      panDraft?.pan,
      profile?.dateOfBirth,
      profile?.firstName,
      profile?.lastName,
      profile?.middleName,
      profile?.panNumber,
      userPhone,
    ],
  );
}
