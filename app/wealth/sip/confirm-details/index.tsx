import { AppButton } from '@/components/ui/button/button';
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
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { ConfirmDetailsHeading } from './_components/confirm-details-heading';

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

/**
 * App screen — manual PAN entry when auto-fetch fails (`5674:21451`).
 * Collects the details, then hands off to the verify screen which runs
 * pre-verification and surfaces per-field errors.
 */
export default function ConfirmDetailsScreen() {
  const colors = useThemeColors();
  const panDraft = useSignupDraftStore((s) => s.panDetails);
  const setPanDetailsDraft = useSignupDraftStore((s) => s.setPanDetailsDraft);

  const [pan, setPan] = useState(panDraft?.pan ?? '');
  const [fullName, setFullName] = useState(panDraft?.fullName ?? '');
  const [dob, setDob] = useState<DobValue>(() => parseDob(panDraft?.dob));
  const [panTouched, setPanTouched] = useState(false);
  const [under18Visible, setUnder18Visible] = useState(false);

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
    toIsoDob(dob) !== null;

  const handleContinue = () => {
    if (!canSubmit) return;

    if (!isAdult(dob)) {
      setUnder18Visible(true);
      return;
    }

    setPanDetailsDraft({
      pan: pan.toUpperCase(),
      fullName: fullName.trim(),
      dob: toIsoDob(dob),
      gender: panDraft?.gender ?? '',
    });

    router.push('/wealth/sip/verify-details' as Href);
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
          <ConfirmDetailsHeading />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            We couldn&apos;t fetch your PAN details from your number. Please
            enter them below to continue.
          </Text>
        </View>

        <InputField
          autoCapitalize="characters"
          error={panError}
          label="PAN"
          placeholder="Enter your PAN"
          required
          value={pan}
          onBlur={() => setPanTouched(true)}
          onChangeValue={(value) => setPan(sanitizePan(value))}
        />

        <InputField
          label="Full name"
          placeholder="Name as per aadhar card"
          required
          value={fullName}
          onChangeValue={setFullName}
        />

        <DobInput
          error={dobError}
          hint="You need to be 18+ to open an account"
          label="Date of birth"
          required
          value={dob}
          onChangeValue={setDob}
        />
      </AppPage>

      <Under18Popup visible={under18Visible} />
    </>
  );
}
