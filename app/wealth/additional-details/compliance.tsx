import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { DetailsIntro } from '@/components/app/wealth/sip/additional-details/details-intro';
import { McqFieldGroup } from '@/components/app/wealth/sip/additional-details/mcq-field-group';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  useAdditionalDetails,
  type AdditionalDetailsDestination,
} from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { router } from 'expo-router';
import { ClipboardCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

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
 * `personal` is the next details screen. Both "details are done" outcomes go to
 * the readiness step instead of the screen the hook's KYC read named: it runs
 * `POST /wealth/pre-verification` (the only trigger that gets the FP investment
 * account created once the profile is complete) and then re-reads the KYC gate
 * on an answer taken after that refresh.
 */
const DESTINATION_ROUTES: Record<AdditionalDetailsDestination, AppRoute> = {
  personal: AppRoute.WealthAdditionalDetails,
  kyc: AppRoute.SipReadiness,
  consent: AppRoute.SipReadiness,
};

/**
 * App screen — additional KYC details (`5176:235827`).
 * Shown after AutoPay mandate success.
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
    router.replace(sipOrder.route(DESTINATION_ROUTES[destination])),
  );
  const [helpVisible, setHelpVisible] = useState(false);
  // Past the mandate, back must not reach the amount screen: the approved
  // mandate is fixed at the amount it was created for. Without an order ID
  // there is no details page to return to, so Home is the honest exit.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId: sipOrder.investmentOrderId,
    lockWhileLoading: true,
    fallbackHref: href(AppRoute.Home),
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
    flow.shows.maritalStatus ? (
      <McqFieldGroup
        key="maritalStatus"
        label="Marital status"
        error={
          flow.invalidField === 'maritalStatus'
            ? 'Select your marital status'
            : undefined
        }
        options={MARITAL_OPTIONS}
        required
        shakeSignal={flow.shakeSignal.maritalStatus}
        value={flow.maritalStatus}
        disabled={flow.actionLoading}
        onChange={flow.setMaritalStatus}
      />
    ) : null,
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
        pageName="Your details"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
      />

      <Stepper
        currentStep={SIP_SETUP_STEP.complianceDetails}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <DetailsIntro
        description="SEBI asks every mutual fund investor for these. It takes about a minute."
        highlightedText="details"
        icon={ClipboardCheck}
        leadingText="A few compliance"
      />

      {/*
        Hairlines between groups, not gaps alone: with four stacked pill rows
        the eye needs a boundary to tell where one question ends and the next
        begins.
      */}
      <View className="w-full rounded-small-card border border-border bg-bg-card px-4 py-6">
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
            boxClassName="h-5 w-5 rounded-[4px]"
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
          <CheckboxInput
            accessibilityLabel="I am a politically exposed person or related to one"
            checked={flow.politicallyExposed}
            boxClassName="h-5 w-5 rounded-[4px]"
            disabled={flow.actionLoading}
            label={
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                I am a politically exposed person (PEP) or related to one.
              </Text>
            }
            size="md"
            onCheckedChange={flow.setPoliticallyExposed}
          />
          {flow.error ? (
            <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
              {flow.error}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={
              flow.actionLoading
                ? 'loading'
                : !flow.accuracyAccepted
                  ? 'disabled'
                  : 'default'
            }
            onPress={() => void flow.submit()}
          >
            Continue
          </Button>
          <SecuredNote>Encrypted and shared only with your RTA</SecuredNote>
        </View>
      </PageFooter>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{
          flow: 'wealth_additional_details',
          screen: 'details_mcq',
        }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </Page>
  );
}
