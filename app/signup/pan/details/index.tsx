import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { AppButton } from '@/components/ui/button/button';
import { PanAlreadyInUsePopup } from '@/components/ui/feedback/pan-already-in-use-popup';
import { PanNotFoundPopup } from '@/components/ui/feedback/pan-not-found-popup';
import { Stepper } from '@/components/ui/feedback/stepper';
import { Under18Popup } from '@/components/ui/feedback/under-18-popup';
import { DobInput, type DobValue } from '@/components/ui/input/dob-input';
import { InputField } from '@/components/ui/input/input-field';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { sanitizePan, validatePan } from '@/lib/utils';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { Text, View } from 'react-native';

import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '../_components/pan-details-heading';
import {
  getFieldErrorsFromPreVerification,
  getLinkedPhoneFromPreVerification,
  isPanAlreadyInUse,
  isPanNotFound,
  type PanVerificationFieldKey,
} from '../_shared/pre-verification-helpers';

type PanState = 'manual' | 'verify';
type PanNext = 'create' | 'verified';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  enter: 'We need a few details to verify your KYC',
  manual:
    "We couldn't fetch your PAN details from your number. Please enter them below to continue.",
  confirm: 'Quick check before we move ahead.',
};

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
 * Consolidated PAN identity screen. One screen, three states:
 * - manual entry when PAN wasn't fetched (`5674:21451` / `4960:23046`),
 * - pre-filled confirm when details were fetched (`4960:23046`),
 * - pre-filled with inline errors when a fetched field mismatched (`5674:21617`).
 *
 * Driven by query params: `state` (`manual` | `verify`) and `next`
 * (`create` — fresh signup → SIP setup, `verified` — PAN fetch flow → success).
 */
export default function PanDetailsScreen() {
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ state?: string; next?: string }>();
  const initialState: PanState = params.state === 'verify' ? 'verify' : 'manual';
  const next: PanNext = params.next === 'verified' ? 'verified' : 'create';

  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);
  const preVerificationResult = useWealthPreVerificationStore((s) => s.result);
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  const [mode, setMode] = useState<PanState>(initialState);

  const [pan, setPan] = useState(panDraft?.pan?.trim().toUpperCase() ?? '');
  const [fullName, setFullName] = useState(panDraft?.fullName ?? '');
  const [dob, setDob] = useState<DobValue>(() => parseDob(panDraft?.dob));
  const [panTouched, setPanTouched] = useState(false);
  const [dobTouched, setDobTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [under18Visible, setUnder18Visible] = useState(false);
  const [panInUseVisible, setPanInUseVisible] = useState(false);
  const [panNotFoundVisible, setPanNotFoundVisible] = useState(false);
  const [linkedPhone, setLinkedPhone] = useState('+91.....***');
  const [submitFieldErrors, setSubmitFieldErrors] = useState<
    Partial<Record<PanVerificationFieldKey, string>>
  >({});
  const [dismissedFields, setDismissedFields] = useState<
    Set<PanVerificationFieldKey>
  >(new Set());

  const variant: PanDetailsHeadingVariant =
    mode === 'verify' ? 'confirm' : next === 'create' ? 'enter' : 'manual';

  // Inline field errors from a fetched pre-verification only matter while
  // confirming pre-filled details.
  const apiFieldErrors = useMemo(
    () =>
      mode === 'verify'
        ? getFieldErrorsFromPreVerification(preVerificationResult)
        : {},
    [mode, preVerificationResult],
  );

  const dismissField = useCallback((field: PanVerificationFieldKey) => {
    setDismissedFields((prev) => new Set(prev).add(field));
    setSubmitFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const nextErrors = { ...prev };
      delete nextErrors[field];
      return nextErrors;
    });
  }, []);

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

  const saveDraft = useCallback(() => {
    setPanDetailsDraft({
      pan: pan.toUpperCase(),
      fullName: fullName.trim(),
      dob: toIsoDob(dob),
      gender: panDraft?.gender ?? '',
    });
  }, [dob, fullName, pan, panDraft?.gender, setPanDetailsDraft]);

  const runPreVerification = useCallback(async () => {
    setSubmitting(true);
    const result = await preVerification
      .mutateAsync({ panNumber: pan.toUpperCase() })
      .then((data) => {
        setPreVerificationResult(data);
        return data;
      })
      .catch(() => null);
    setSubmitting(false);
    return result;
  }, [pan, preVerification, setPreVerificationResult]);

  const handleContinue = async () => {
    setPanTouched(true);
    setDobTouched(true);
    if (!canSubmit) return;

    if (!isAdult(dob)) {
      setUnder18Visible(true);
      return;
    }

    saveDraft();

    // Manual entry inside the PAN-fetch flow just hands off to the pre-filled
    // confirm state on the same screen.
    if (mode === 'manual' && next === 'verified') {
      setMode('verify');
      return;
    }

    const result = await runPreVerification();

    if (result != null && isPanAlreadyInUse(result)) {
      setLinkedPhone(getLinkedPhoneFromPreVerification(result));
      setPanInUseVisible(true);
      return;
    }

    // Fresh signup entry → SIP setup, matching the original signup flow.
    if (next === 'create') {
      if (result != null && isPanNotFound(result)) {
        setPanNotFoundVisible(true);
        return;
      }
      router.replace('/wealth/sip/invest/create' as Href);
      return;
    }

    // Confirming fetched details → stay put on a blocking field mismatch.
    if (result != null) {
      const fieldErrors = getFieldErrorsFromPreVerification(result);
      if (Object.keys(fieldErrors).length > 0) {
        applyFieldErrors(fieldErrors, setSubmitFieldErrors, setDismissedFields);
        return;
      }
    }

    router.replace('/signup/pan/verified' as Href);
  };

  return (
    <>
      <AppPage
        contentClassName="gap-space-24"
        footer={
          <View className="w-full gap-space-16">
            <AppButton
              showTrailingArrow={variant === 'enter'}
              size="large"
              disabled={!canSubmit}
              loading={submitting}
              onPress={handleContinue}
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
          <PanDetailsHeading variant={variant} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            {SUBTITLE[variant]}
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
      <PanNotFoundPopup
        visible={panNotFoundVisible}
        onRecheckPan={() => setPanNotFoundVisible(false)}
      />
    </>
  );
}
