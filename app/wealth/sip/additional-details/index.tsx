import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { McqFieldGroup } from '@/components/app/wealth/sip/additional-details/mcq-field-group';
import { useAdditionalDetails } from '@/hooks/wealth/sip/additional-details';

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
  const flow = useAdditionalDetails(() =>
    router.push(ROUTES.sipAdditionalDetailsPersonal),
  );

  if (flow.loading)
    return (
      <Page>
        <View className="bg-bg-muted h-80 w-full animate-pulse rounded-small-card" />
      </Page>
    );
  if (flow.loadError)
    return (
      <Page>
        <View className="gap-space-16">
          <Text className="text-semantic-error">
            We couldn&apos;t load your details.
          </Text>
          <Button onPress={() => void flow.retry()}>Retry</Button>
        </View>
      </Page>
    );

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Your details"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />

      <Stepper currentStep={5} totalSteps={7} />

      <View className="gap-space-8">
        <Text style={textStyleProps(mobileTextStyles.h1)}>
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
          value={flow.maritalStatus}
          onChange={flow.setMaritalStatus}
        />
        <McqFieldGroup
          label="Gender"
          options={GENDER_OPTIONS}
          required
          value={flow.gender}
          onChange={flow.setGender}
        />
        <McqFieldGroup
          label="Annual Income"
          options={INCOME_OPTIONS}
          required
          value={flow.income}
          onChange={flow.setIncome}
        />
        <McqFieldGroup
          label="Your occupation"
          options={OCCUPATION_OPTIONS}
          required
          value={flow.occupation}
          onChange={flow.setOccupation}
        />
      </View>

      <PageFooter>
        <View className="w-full gap-space-16">
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-primary',
            })}
          >
            I, confirm above information is accurate, I am an Indian Resident
            and I am not a politically exposed person (PEP) or related to one.
          </Text>
          {flow.error ? (
            <Text className="text-semantic-error">{flow.error}</Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={
              !flow.canSubmit || flow.actionLoading ? 'disabled' : 'default'
            }
            onPress={() => void flow.submit()}
          >
            {flow.actionLoading ? 'Saving…' : 'Continue'}
          </Button>
        </View>
      </PageFooter>
    </Page>
  );
}
