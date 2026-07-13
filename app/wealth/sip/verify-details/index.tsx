import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { AppButton } from '@/components/ui/button/button';
import { PanAlreadyInUsePopup } from '@/components/ui/feedback/pan-already-in-use-popup';
import { Stepper } from '@/components/ui/feedback/stepper';
import { Under18Popup } from '@/components/ui/feedback/under-18-popup';
import { DobInput, type DobValue } from '@/components/ui/input/dob-input';
import { InputField } from '@/components/ui/input/input-field';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { sanitizePan, validatePan } from '@/lib/utils';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { Text, View } from 'react-native';

import {
  getFieldErrorsFromPreVerification,
  getLinkedPhoneFromPreVerification,
  isPanAlreadyInUse,
  type PanVerificationFieldKey,
} from '../_shared/pre-verification-helpers';

function parseDob(iso: string | null | undefined): DobValue {
  if (!iso) return { day: '', month: '', year: '' };
  const [year = '', month = '', day = ''] = iso.split('-');
  return { day, month, year };
}

function toIsoDob(value: DobValue): string | null {
  if (
    value.day.length !== 2 ||
    value.month.length !== 2 ||
    value.year.length !== 4
  ) {
    return null;
  }
  return `${value.year}-${value.month}-${value.day}`;
}

function isValidCalendarDob(value: DobValue): boolean {
  const iso = toIsoDob(value);
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const [year, month, day] = iso.split('-').map(Number);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function isAdult(value: DobValue): boolean {
  const iso = toIsoDob(value);
  if (!iso) return false;
  const birth = new Date(iso);
  if (Number.isNaN(birth.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 18;
}

function applyFieldErrors(
  errors: Partial<Record<PanVerificationFieldKey, string>>,
  setSubmitFieldErrors: Dispatch<
    SetStateAction<Partial<Record<PanVerificationFieldKey, string>>>
  >,
  setDismissedFields: Dispatch<SetStateAction<Set<PanVerificationFieldKey>>>,
) {
  setSubmitFieldErrors(errors);
  setDismissedFields((prev) => {
    const next = new Set(prev);
    for (const key of Object.keys(errors) as PanVerificationFieldKey[]) {
      if (errors[key]) next.delete(key);
    }
    return next;
  });
}

/**
 * Pre-filled PAN form when fetch succeeded but KYC failed (`4960:23046`),
 * including user-refilled valid state (`5674:21617`).
 */
export default function VerifyDetailsScreen() {
  const colors = useThemeColors();
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);
  const preVerificationResult = useWealthPreVerificationStore((s) => s.result);
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  // Pre-existing info comes from the draft — either auto-fetched during
  // `processing` or typed on the manual `confirm-details` screen.
  const fetchedPan = panDraft?.pan?.trim().toUpperCase() ?? '';
  const fetchedName = panDraft?.fullName ?? '';
  const fetchedDob = panDraft?.dob ?? null;

  const [pan, setPan] = useState(fetchedPan);
  const [fullName, setFullName] = useState(fetchedName);
  const [dob, setDob] = useState<DobValue>(() => parseDob(fetchedDob));
  const [panTouched, setPanTouched] = useState(false);
  const [dobTouched, setDobTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [under18Visible, setUnder18Visible] = useState(false);
  const [panInUseVisible, setPanInUseVisible] = useState(false);
  const [linkedPhone, setLinkedPhone] = useState('+91.....***');
  const [submitFieldErrors, setSubmitFieldErrors] = useState<
    Partial<Record<PanVerificationFieldKey, string>>
  >({});
  const [dismissedFields, setDismissedFields] = useState<
    Set<PanVerificationFieldKey>
  >(new Set());

  const apiFieldErrors = useMemo(
    () => getFieldErrorsFromPreVerification(preVerificationResult),
    [preVerificationResult],
  );

  const dismissField = useCallback((field: PanVerificationFieldKey) => {
    setDismissedFields((prev) => new Set(prev).add(field));
    setSubmitFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  useEffect(() => {
    if (!fetchedPan && !fetchedName && !fetchedDob) return;

    setPanDetailsDraft({
      pan: fetchedPan,
      fullName: fetchedName,
      dob: fetchedDob,
      gender: panDraft?.gender ?? '',
    });
  }, [
    fetchedDob,
    fetchedName,
    fetchedPan,
    panDraft?.gender,
    setPanDetailsDraft,
  ]);

  const resolveFieldError = useCallback(
    (
      field: PanVerificationFieldKey,
      validationError?: string,
    ): string | undefined => {
      if (!dismissedFields.has(field)) {
        if (submitFieldErrors[field]) return submitFieldErrors[field];
        if (apiFieldErrors[field]) return apiFieldErrors[field];
      }
      return validationError;
    },
    [apiFieldErrors, dismissedFields, submitFieldErrors],
  );

  const panValidationError = useMemo(() => {
    if (!panTouched || pan.length === 0) return undefined;
    if (!validatePan(pan)) return 'Enter a valid PAN number';
    return undefined;
  }, [pan, panTouched]);

  const nameValidationError = useMemo(() => {
    if (fullName.trim().length === 0) return undefined;
    if (fullName.trim().length < 2) return 'Enter your full name';
    return undefined;
  }, [fullName]);

  const dobValidationError = useMemo(() => {
    if (!dobTouched) return undefined;
    const complete =
      dob.day.length === 2 && dob.month.length === 2 && dob.year.length === 4;
    if (!complete) return 'Enter a valid date of birth';
    if (!isValidCalendarDob(dob)) return 'Enter a valid date of birth';
    if (!isAdult(dob)) return 'You must be 18 or older to open an account';
    return undefined;
  }, [dob, dobTouched]);

  const panError = resolveFieldError('pan', panValidationError);
  const nameError = resolveFieldError('name', nameValidationError);
  const dobError = resolveFieldError('dob', dobValidationError);

  const canSubmit =
    validatePan(pan) &&
    fullName.trim().length >= 2 &&
    isValidCalendarDob(dob) &&
    isAdult(dob) &&
    !submitting;

  const handleVerify = async () => {
    setPanTouched(true);
    setDobTouched(true);

    if (!canSubmit) return;

    if (!isAdult(dob)) {
      setUnder18Visible(true);
      return;
    }

    setSubmitting(true);

    const isoDob = toIsoDob(dob);
    const panNumber = pan.toUpperCase();
    setPanDetailsDraft({
      pan: panNumber,
      fullName: fullName.trim(),
      dob: isoDob,
      gender: panDraft?.gender ?? '',
    });

    const result = await preVerification
      .mutateAsync({ panNumber })
      .then((data) => {
        setPreVerificationResult(data);
        return data;
      })
      .catch(() => null);

    setSubmitting(false);

    // Only stay on this screen for a *blocking* problem: PAN already in use,
    // or a field that failed verification (name/dob/pan mismatch). Anything
    // else — including an unreachable API — proceeds to the success screen.
    if (result != null) {
      if (isPanAlreadyInUse(result)) {
        setLinkedPhone(getLinkedPhoneFromPreVerification(result));
        setPanInUseVisible(true);
        return;
      }

      const fieldErrors = getFieldErrorsFromPreVerification(result);
      if (Object.keys(fieldErrors).length > 0) {
        applyFieldErrors(fieldErrors, setSubmitFieldErrors, setDismissedFields);
        return;
      }
    }

    // Confirmed → success screen, which then continues to email.
    router.replace('/wealth/sip/pan-verified' as Href);
  };

  return (
    <>
      <AppPage
        contentClassName="gap-space-24"
        footer={
          <View className="w-full gap-space-16">
            <AppButton
              size="large"
              disabled={!canSubmit}
              loading={submitting}
              onPress={handleVerify}
            >
              Verify PAN
            </AppButton>
            <View className="flex-row items-center justify-center gap-space-4">
              <Ionicons
                color={colors.brand.secondary}
                name="shield-checkmark"
                size={16}
              />
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Read-only KYC check · Capline Ventures · ARN 330047
              </Text>
            </View>
          </View>
        }
        header={
          <>
            <PageHeader
              showBack
              title="Verify identity"
              onBackPress={() => router.back()}
              onHelpPress={() => {}}
            />
            <View className="h-px w-full bg-border-subtle" />
          </>
        }
        pinFooter
        scroll
      >
        <Stepper currentStep={1} totalSteps={7} />

        <View className="gap-space-8">
          <Text
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
          >
            <Text className="text-text-primary">Confirm your </Text>
            <Text className="text-brand-secondary">details</Text>
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            Quick check before we move ahead.
          </Text>
        </View>

        <InputField
          autoCapitalize="characters"
          error={panError}
          hint="Example: ABCDE1234F"
          label="PAN"
          required
          value={pan}
          onBlur={() => setPanTouched(true)}
          onChangeValue={(value) => {
            dismissField('pan');
            setPan(sanitizePan(value));
          }}
        />

        <InputField
          error={nameError}
          hint={
            nameError
              ? undefined
              : 'As it appears on your PAN card. Mention your middle-name if applies.'
          }
          label="Full name"
          required
          value={fullName}
          onChangeValue={(value) => {
            dismissField('name');
            setFullName(value);
          }}
        />

        <DobInput
          error={dobError}
          hint="You must be 18 or older to open an account"
          label="Date of birth"
          required
          value={dob}
          onChangeValue={(value) => {
            dismissField('dob');
            setDobTouched(true);
            setDob(value);
          }}
        />
      </AppPage>

      <Under18Popup visible={under18Visible} />
      <PanAlreadyInUsePopup
        linkedPhone={linkedPhone}
        visible={panInUseVisible}
        onChangePan={() => setPanInUseVisible(false)}
      />
    </>
  );
}
