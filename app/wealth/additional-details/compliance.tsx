import { FeedbackState, IconButton } from '@/components/app/_shared';
import { McqFieldGroup } from '@/components/app/wealth/sip/additional-details/mcq-field-group';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useAdditionalDetails } from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { ADDITIONAL_DETAILS_STEP_ROUTES } from '@/lib/wealth/additional-details-routes';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

const GENDER_OPTIONS = [
  { value: 'male' as const, label: 'Male' },
  { value: 'female' as const, label: 'Female' },
  { value: 'other' as const, label: 'Other' },
];

const MARITAL_OPTIONS = [
  { value: 'single' as const, label: 'Single' },
  { value: 'married' as const, label: 'Married' },
];

const INCOME_OPTIONS = [
  { value: 'lt_5l' as const, label: '< 5L' },
  { value: '5_10l' as const, label: '5 - 10L' },
  { value: '10_25l' as const, label: '10 - 25L' },
  { value: 'gt_25l' as const, label: '> 25L' },
];

const OCCUPATION_OPTIONS = [
  { value: 'salaried' as const, label: 'Salaried' },
  { value: 'business' as const, label: 'Business' },
  { value: 'other' as const, label: 'Other' },
];

export default function AdditionalDetailsScreen() {
  return (
    <ErrorBoundary flow="wealth_additional_details" screen="details_mcq">
      <AdditionalDetailsFlow />
    </ErrorBoundary>
  );
}

function AdditionalDetailsFlow() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const flow = useAdditionalDetails((destination) =>
    router.replace(sipOrder.route(ADDITIONAL_DETAILS_STEP_ROUTES[destination])),
  );

  const sipBack = useSipCreationBackNavigation({
    investmentOrderId: sipOrder.investmentOrderId,
    lockWhileLoading: true,
    step: 'compliance',
  });

  useEffect(() => {
    if (flow.sessionMissing) router.replace(href(AppRoute.SignupVerifyMobile));
  }, [flow.sessionMissing]);

  let loadErrorAction: (() => void) | undefined;
  if (!flow.retrying) {
    loadErrorAction = flow.blocked ? flow.openHelp : () => void flow.retry();
  }

  let submitStatus: 'loading' | 'disabled' | 'default' = 'default';
  if (flow.actionDisabled) submitStatus = 'disabled';
  if (flow.actionLoading) submitStatus = 'loading';

  if (flow.loading)
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={9} />
        <CardSkeleton height={9} />
      </Page>
    );
  if (flow.loadError)
    return (
      <Page>
        <FeedbackState
          actionLabel={flow.blocked ? 'Contact support' : 'Retry'}
          description={flow.loadError}
          title="Couldn't load your details"
          onAction={loadErrorAction}
        />
      </Page>
    );

  const groups = [
    flow.shows.gender ? (
      <McqFieldGroup
        key="gender"
        label="Gender"
        error={
          flow.invalidField === 'gender' ? 'Select your gender' : undefined
        }
        options={GENDER_OPTIONS}
        required
        shakeSignal={flow.shakeSignal.gender}
        value={flow.gender}
        disabled={flow.actionLoading}
        onChange={flow.setGender}
      />
    ) : null,
    flow.shows.marital ? (
      <McqFieldGroup
        key="marital"
        label="Your marital status"
        error={
          flow.invalidField === 'marital'
            ? 'Select your marital status'
            : undefined
        }
        options={MARITAL_OPTIONS}
        required
        shakeSignal={flow.shakeSignal.marital}
        value={flow.marital}
        disabled={flow.actionLoading}
        onChange={flow.setMarital}
      />
    ) : null,
    flow.shows.income ? (
      <McqFieldGroup
        key="income"
        label="Annual income"
        error={
          flow.invalidField === 'income'
            ? 'Select your annual income'
            : undefined
        }
        options={INCOME_OPTIONS}
        required
        shakeSignal={flow.shakeSignal.income}
        value={flow.income}
        disabled={flow.actionLoading}
        onChange={flow.setIncome}
      />
    ) : null,
    flow.shows.occupation ? (
      <McqFieldGroup
        key="occupation"
        label="Your occupation"
        error={
          flow.invalidField === 'occupation'
            ? 'Select your occupation'
            : undefined
        }
        options={OCCUPATION_OPTIONS}
        required
        shakeSignal={flow.shakeSignal.occupation}
        value={flow.occupation}
        disabled={flow.actionLoading}
        onChange={flow.setOccupation}
      />
    ) : null,
    flow.shows.pep ? (
      <Text
        key="pep"
        className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
      >
        By continuing, you confirm you are not a politically exposed person
        (PEP) or related to one.
      </Text>
    ) : null,
  ].filter((group) => group !== null);

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.COMPLIANCE_DETAILS}
        pageName="Your details"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
      />

      <View className="gap-2">
        <PageHeading leadingText="A few last" highlightedText="details" />
        <Text className="font-mulish text-mobile-body-text text-text-secondary">
          Required by SEBI to create your account
        </Text>
      </View>
      <View className="w-full  rounded-xl  border border-border bg-bg-card px-4 py-6">
        {groups.map((group, index) => (
          <View key={group.key} className="w-full">
            {index > 0 ? (
              <View className="my-5 h-px w-full bg-border-subtle" />
            ) : null}
            {group}
          </View>
        ))}
      </View>

      <PageFooter>
        <View className="w-full gap-4">
          {flow.error ? (
            <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
              {flow.error}
            </Text>
          ) : null}
          {flow.progressLabel ? (
            <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
              {flow.progressLabel}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={submitStatus}
            onPress={() => void flow.submit()}
          >
            {flow.actionLabel}
          </Button>
          <SecuredNote>
            Your information is encrypted and securely protected
          </SecuredNote>
        </View>
      </PageFooter>
    </Page>
  );
}
