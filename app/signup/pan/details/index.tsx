import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { PanAlreadyInUsePopup } from '@/components/app/signup/pan/pan-already-in-use-popup';
import { PanNotFoundPopup } from '@/components/app/signup/pan/pan-not-found-popup';
import { Under18Popup } from '@/components/app/signup/pan/under-18-popup';
import { Button } from '@/components/ui-v2/button';
import { DateInput } from '@/components/ui-v2/date-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES, verifyEmailRoute } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { sanitizePan, validatePan } from '@/lib/utils';
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { Text, View } from 'react-native';

import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '@/components/app/signup/pan/pan-details-heading';
import {
  getFieldErrorsFromPreVerification,
  getLinkedPhoneFromPreVerification,
  isPanAlreadyInUse,
  isPanDetailsFetched,
  isPanDetailsFetchedButNotVerified,
  isPanNotFound,
  type PanVerificationFieldKey,
} from '@/lib/kyc';

import { PanFetchingScreen } from './_screens/fetching-screen';
import { PanVerifiedScreen } from './_screens/verified-screen';

type PanState = 'manual' | 'verify';
type PanNext = 'create' | 'verified';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  enter: 'We need a few details to verify your KYC',
  manual:
    "We couldn't fetch your PAN details from your number. Please enter them below to continue.",
  confirm: 'Quick check before we move ahead.',
};

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function isAdult(iso: string): boolean {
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

const fieldLabelClass = `${textStyleClassName(mobileTextStyles.secondary)} font-mulish-bold text-text-primary`;
const requiredMarkClass = `${textStyleClassName(mobileTextStyles.tertiary)} font-mulish-bold text-semantic-error`;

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

type PanStep = 'fetching' | 'form' | 'verified';

const FETCHING_MIN_MS = 2500;
const VERIFIED_MIN_MS = 2500;

/**
 * PAN identity — one route, state-driven
 * (`5174:235762` → `5674:21451`/`4960:23046` → `5674:21781`):
 * - `fetching`: pre-verification lookup interstitial,
 * - `form`: manual entry (nothing fetched) or pre-filled confirm/fix,
 * - `verified`: success, auto-continues to email verify.
 *
 * Entering with a `state` query param (`manual` | `verify`) skips the fetch
 * and opens the form directly; `next=create` then exits to SIP create.
 */
export default function PanDetailsScreen() {
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ state?: string; next?: string }>();
  const hasStateParam = params.state != null;
  const initialState: PanState =
    params.state === 'verify' ? 'verify' : 'manual';
  // The fetch entry (no params) always exits via the verified state.
  const next: PanNext = hasStateParam
    ? params.next === 'verified'
      ? 'verified'
      : 'create'
    : 'verified';

  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const aadhaarName = useSignupDraftStore((s) => s.aadhaarName);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);
  const preVerificationResult = useWealthPreVerificationStore((s) => s.result);
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  const [step, setStep] = useState<PanStep>(
    hasStateParam ? 'form' : 'fetching',
  );
  // `manual` (fetch failed → type it) vs `verify` (fetched → confirm/fix).
  // Decided once — by the fetch result or the entry param — never a
  // sequential step inside the form.
  const [mode, setMode] = useState<PanState>(initialState);

  // Fetch entry: run the pre-verification lookup, then open the form in the
  // mode the result dictates.
  useEffect(() => {
    if (step !== 'fetching') return;
    let cancelled = false;

    const run = async () => {
      const minDelay = new Promise((resolve) =>
        setTimeout(resolve, FETCHING_MIN_MS),
      );
      const panNumber = panDraft?.pan?.trim().toUpperCase();
      const verification = preVerification
        .mutateAsync(panNumber ? { panNumber } : {})
        .then((result) => {
          setPreVerificationResult(result);
          return result;
        })
        .catch(() => null);

      const [result] = await Promise.all([verification, minDelay]);
      if (cancelled) return;

      setMode(
        isPanDetailsFetched(result) || isPanDetailsFetchedButNotVerified(result)
          ? 'verify'
          : 'manual',
      );
      setStep('form');
    };

    void run();
    return () => {
      cancelled = true;
    };
    // The mutation object changes identity every render; the step guard +
    // cancelled flag make this safe to key on `step` alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Verified: brief success beat, then continue to email verify.
  useEffect(() => {
    if (step !== 'verified') return;
    const timer = setTimeout(() => {
      router.replace(verifyEmailRoute({ redirect: ROUTES.bankAccountAdd }));
    }, VERIFIED_MIN_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const [pan, setPan] = useState(panDraft?.pan?.trim().toUpperCase() ?? '');
  const [fullName, setFullName] = useState(
    panDraft?.fullName || aadhaarName || '',
  );
  const [dobIso, setDobIso] = useState<string | null>(panDraft?.dob ?? null);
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
    if (!dobIso) return 'Enter a valid date of birth';
    if (!isAdult(dobIso)) return 'You must be 18 or older to open an account';
    return undefined;
  }, [dobIso, dobTouched]);

  const panError = resolveFieldError('pan', panValidationError);
  const nameError = resolveFieldError('name', nameValidationError);
  const dobError = resolveFieldError('dob', dobValidationError);

  const canSubmit =
    validatePan(pan) &&
    fullName.trim().length >= 2 &&
    dobIso !== null &&
    isAdult(dobIso) &&
    !submitting;

  const saveDraft = useCallback(() => {
    setPanDetailsDraft({
      pan: pan.toUpperCase(),
      fullName: fullName.trim(),
      dob: dobIso,
      gender: panDraft?.gender ?? '',
    });
  }, [dobIso, fullName, pan, panDraft?.gender, setPanDetailsDraft]);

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

    if (!dobIso || !isAdult(dobIso)) {
      setUnder18Visible(true);
      return;
    }

    saveDraft();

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
      router.replace(ROUTES.investCreate);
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

    setStep('verified');
  };

  if (step === 'fetching') return <PanFetchingScreen />;
  if (step === 'verified') return <PanVerifiedScreen />;

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName={variant === 'confirm' ? 'Verify' : 'Enter PAN'}
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={<IconButton variant="help" onPress={() => {}} />}
        />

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

        <TextInput
          autoCapitalize="characters"
          error={panError}
          label="PAN"
          required
          value={pan}
          onBlur={() => setPanTouched(true)}
          onChangeText={(value) => {
            dismissField('pan');
            setPan(sanitizePan(value));
          }}
        />

        <TextInput
          error={nameError}
          label="Full name"
          required
          value={fullName}
          onChangeText={(value) => {
            dismissField('name');
            setFullName(value);
          }}
        />

        <View className="gap-space-4">
          <Text className={fieldLabelClass}>
            Date of birth <Text className={requiredMarkClass}>*</Text>
          </Text>
          <DateInput
            defaultValue={panDraft?.dob ?? undefined}
            error={dobError}
            onChange={(date) => {
              dismissField('dob');
              setDobTouched(true);
              setDobIso(date ? toIsoDate(date) : null);
            }}
          />
        </View>

        <PageFooter>
          <View className="w-full gap-space-16">
            <Button
              icon={variant === 'enter' ? ArrowRight : undefined}
              size="lg"
              widthStyle="fill"
              status={
                submitting ? 'loading' : !canSubmit ? 'disabled' : 'default'
              }
              onPress={handleContinue}
            >
              Verify PAN
            </Button>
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
        </PageFooter>
      </Page>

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
