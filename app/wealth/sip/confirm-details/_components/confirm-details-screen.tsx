import { useTriggerWealthPreVerificationMutation } from '@/api/queries/wealth/useWealthQueries';
import { sanitizePan, validatePan } from '@/app/signup/verify/helpers';
import { AppButton } from '@/components/ui/button/button';
import { CalendarDrawer } from '@/components/ui/calendar/calendar-drawer';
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
import { useSignupDraftStore } from '@/store/onboarding';
import { useWealthPreVerificationStore } from '@/store/wealth';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import {
  getLinkedPhoneFromPreVerification,
  isPanAlreadyInUse,
  isPanNotFound,
} from '../../_shared/pre-verification-helpers';
import { ConfirmDetailsHeading } from './confirm-details-heading';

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

function dobToDate(value: DobValue): Date | undefined {
  const iso = toIsoDob(value);
  if (!iso) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function dateToDob(date: Date): DobValue {
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: String(date.getMonth() + 1).padStart(2, '0'),
    year: String(date.getFullYear()),
  };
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

/** App screen — PAN pre-filled confirmation form (`4960:23106`). */
export default function ConfirmDetailsScreen() {
  const colors = useThemeColors();
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);
  const setPreVerificationResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );
  const preVerification = useTriggerWealthPreVerificationMutation();

  const [pan, setPan] = useState(panDraft?.pan ?? '');
  const [fullName, setFullName] = useState(panDraft?.fullName ?? '');
  const [dob, setDob] = useState<DobValue>(() => parseDob(panDraft?.dob));
  const [panTouched, setPanTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dobDrawerVisible, setDobDrawerVisible] = useState(false);
  const [under18Visible, setUnder18Visible] = useState(false);
  const [panInUseVisible, setPanInUseVisible] = useState(false);
  const [panNotFoundVisible, setPanNotFoundVisible] = useState(false);
  const [linkedPhone, setLinkedPhone] = useState('+91.....***');
  const [draftDobDate, setDraftDobDate] = useState<Date | undefined>(() =>
    dobToDate(parseDob(panDraft?.dob)),
  );

  const panError = useMemo(() => {
    if (!panTouched || pan.length === 0) return undefined;
    if (!validatePan(pan)) return 'Enter a valid PAN number';
    return undefined;
  }, [pan, panTouched]);

  const dobError = useMemo(() => {
    const iso = toIsoDob(dob);
    if (!iso) return undefined;
    if (!isAdult(dob)) return 'You must be 18 or older to open an account';
    return undefined;
  }, [dob]);

  const canSubmit =
    validatePan(pan) &&
    fullName.trim().length >= 2 &&
    toIsoDob(dob) !== null &&
    !submitting;

  const handleVerify = async () => {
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

    // PAN valid but name mismatched against NSDL → recovery screen.
    const result = await preVerification
      .mutateAsync({ panNumber })
      .then((data) => {
        setPreVerificationResult(data);
        return data;
      })
      .catch(() => null);

    setSubmitting(false);

    if (result != null && isPanAlreadyInUse(result)) {
      setLinkedPhone(getLinkedPhoneFromPreVerification(result));
      setPanInUseVisible(true);
      return;
    }

    if (result != null && isPanNotFound(result)) {
      setPanNotFoundVisible(true);
      return;
    }

    const nameMismatch =
      result != null &&
      result.panVerified === true &&
      Boolean(result.name?.status) &&
      result.name.status !== 'verified';

    router.replace(
      (nameMismatch
        ? '/wealth/sip/name-mismatch'
        : '/wealth/sip/pan-verified') as Href,
    );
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
          <ConfirmDetailsHeading />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            We pulled this from your number. Quick check before we move ahead.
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
          onChangeValue={(value) => setPan(sanitizePan(value))}
        />

        <InputField
          hint="As it appears on your PAN card. Mention your middle-name if applies."
          label="Full name"
          required
          value={fullName}
          onChangeValue={setFullName}
        />

        <DobInput
          error={dobError}
          hint="You need to be 18+ to open an account"
          label="Date of birth"
          required
          single
          value={dob}
          onChangeValue={setDob}
          onPress={() => {
            setDraftDobDate(dobToDate(dob) ?? draftDobDate);
            setDobDrawerVisible(true);
          }}
        />

        <CalendarDrawer
          confirmLabel="Confirm"
          subtitle="You need to be 18+ to open an account"
          title="Date of birth"
          value={draftDobDate}
          visible={dobDrawerVisible}
          onChange={setDraftDobDate}
          onClose={() => setDobDrawerVisible(false)}
          onConfirm={(date) => setDob(dateToDob(date))}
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
