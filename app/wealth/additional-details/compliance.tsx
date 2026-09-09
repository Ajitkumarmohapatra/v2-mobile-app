import { FeedbackState, IconButton } from '@/components/app/_shared';
import { McqFieldGroup } from '@/components/app/wealth/sip/additional-details/mcq-field-group';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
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

/**
 * App screen — the remaining compliance answers (`5176:235827`), the last of the
 * three additional-details steps. Shown after the personal-details step.
 */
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
  // Past the mandate, back must not reach the amount screen: the approved
  // mandate is fixed at the amount it was created for. Without an order ID
  // there is no details page to return to, so Home is the honest exit.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId: sipOrder.investmentOrderId,
    lockWhileLoading: true,
    step: 'compliance',
  });

  useEffect(() => {
    if (flow.sessionMissing) router.replace(href(AppRoute.SignupVerifyMobile));
  }, [flow.sessionMissing]);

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
          onAction={
            flow.retrying
              ? undefined
              : flow.blocked
                ? flow.openHelp
                : () => void flow.retry()
          }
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
  ].filter(Boolean);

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
          <View key={index} className="w-full">
            {index > 0 ? (
              <View className="my-5 h-px w-full bg-border-subtle" />
            ) : null}
            {group}
          </View>
        ))}
      </View>

      <PageFooter>
        <View className="w-full gap-4">
          <CheckboxInput
            accessibilityLabel="I confirm the above information is accurate and I am an Indian Resident"
            checked={flow.accuracyAccepted}
            boxClassName="h-5 w-5 rounded"
            className="gap-3"
            disabled={flow.actionLoading}
            label={
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                I confirm the above information is accurate and I am an Indian
                Resident.
              </Text>
            }
            size="md"
            onCheckedChange={flow.setAccuracyAccepted}
          />
          {/* Worded as a negative declaration, so the tick is the inverse of
              the PEP flag the hook submits. */}
          <CheckboxInput
            accessibilityLabel="I am not a politically exposed person or related to one"
            checked={!flow.politicallyExposed}
            boxClassName="h-5 w-5 rounded"
            className="gap-3"
            disabled={flow.actionLoading}
            label={
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                I am not a politically exposed person (PEP) or related to one.
              </Text>
            }
            size="md"
            onCheckedChange={(checked) => flow.setPoliticallyExposed(!checked)}
          />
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
            status={
              flow.actionLoading
                ? 'loading'
                : !flow.accuracyAccepted || flow.actionDisabled
                  ? 'disabled'
                  : 'default'
            }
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
