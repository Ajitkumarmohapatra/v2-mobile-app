import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { McqFieldGroup } from './_components/mcq-field-group';

type MaritalStatus = 'single' | 'married';
type Gender = 'male' | 'female' | 'other';
type AnnualIncome = 'lt_1l' | '1_10l' | 'gt_10l';
type Occupation = 'salaried' | 'business' | 'other';

const MARITAL_OPTIONS = [
  { value: 'single' as const, label: 'Single' },
  { value: 'married' as const, label: 'Married' },
];

const GENDER_OPTIONS = [
  { value: 'male' as const, label: 'Male' },
  { value: 'female' as const, label: 'Female' },
  { value: 'other' as const, label: 'Other' },
];

const INCOME_OPTIONS = [
  { value: 'lt_1l' as const, label: '< 1L' },
  { value: '1_10l' as const, label: '1 - 10L' },
  { value: 'gt_10l' as const, label: '> 10L' },
];

const OCCUPATION_OPTIONS = [
  { value: 'salaried' as const, label: 'Salaried' },
  { value: 'business' as const, label: 'Business' },
  { value: 'other' as const, label: 'Other' },
];

/**
 * App screen — additional KYC details (`5176:235827`).
 * Shown after AutoPay mandate success.
 */
export default function AdditionalDetailsScreen() {
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus | null>(
    null,
  );
  const [gender, setGender] = useState<Gender | null>(null);
  const [annualIncome, setAnnualIncome] = useState<AnnualIncome | null>(null);
  const [occupation, setOccupation] = useState<Occupation | null>(null);

  const canContinue = useMemo(
    () =>
      maritalStatus !== null &&
      gender !== null &&
      annualIncome !== null &&
      occupation !== null,
    [annualIncome, gender, maritalStatus, occupation],
  );

  const handleContinue = () => {
    if (!canContinue) return;
    router.push('/wealth/sip/additional-details/personal' as Href);
  };

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-primary',
            })}
          >
            I, confirm above information is accurate, I am an Indian Resident and
            I am not a politically exposed person (PEP) or related to one.
          </Text>
          <AppButton
            size="large"
            disabled={!canContinue}
            onPress={handleContinue}
          >
            Continue
          </AppButton>
        </View>
      }
      header={
        <>
          <PageHeader
            showBack
            title="Your details"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </>
      }
      pinFooter
      scroll
    >
      <Stepper currentStep={5} totalSteps={7} />

      <View className="gap-space-8">
        <Text
          style={{
            fontFamily: fontFamilies.denton.medium,
            fontSize: 32,
            lineHeight: 38.4,
          }}
        >
          <Text className="text-text-primary">A few last </Text>
          <Text className="text-brand-secondary">details</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Required by SEBI to create your account
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-space-24 rounded-small-card border border-border bg-bg-card px-space-16 py-space-24">
        <McqFieldGroup
          label="Marital status"
          options={MARITAL_OPTIONS}
          required
          value={maritalStatus}
          onChange={setMaritalStatus}
        />
        <McqFieldGroup
          label="Gender"
          options={GENDER_OPTIONS}
          required
          value={gender}
          onChange={setGender}
        />
        <McqFieldGroup
          label="Annual Income"
          options={INCOME_OPTIONS}
          required
          value={annualIncome}
          onChange={setAnnualIncome}
        />
        <McqFieldGroup
          label="Your occupation"
          options={OCCUPATION_OPTIONS}
          required
          value={occupation}
          onChange={setOccupation}
        />
      </View>
    </AppPage>
  );
}
