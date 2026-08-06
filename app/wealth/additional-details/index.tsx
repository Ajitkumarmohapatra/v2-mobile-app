import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { DetailsIntro } from '@/components/app/wealth/sip/additional-details/details-intro';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { DateInput } from '@/components/ui-v2/date-input';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  usePersonalDetails,
  type PersonalDetailsDestination,
} from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import { getPanDobRange } from '@/lib/utils';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { router } from 'expo-router';
import { UserRoundCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

/**
 * Both "details are done" outcomes go to the readiness step, never straight to
 * the screen the hook's KYC read named.
 *
 * That step runs `POST /wealth/pre-verification` — the only thing that
 * re-enters core-server's FP onboarding chain now the profile is complete, and
 * therefore the only thing that gets the FP investment account created. It then
 * re-reads the KYC gate itself, on an answer taken *after* that refresh, and
 * routes to KYC or consent from there.
 */
const DESTINATION_ROUTES: Record<PersonalDetailsDestination, AppRoute> = {
  kyc: AppRoute.SipReadiness,
  consent: AppRoute.SipReadiness,
};

const fieldLabelClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

/**
 * App screen — personal KYC text fields (`4960:25552`).
 * Shown after the compliance additional-details step.
 */
export default function PersonalDetailsScreen() {
  return (
    <ErrorBoundary flow="wealth_additional_details" screen="details_personal">
      <PersonalDetailsFlow />
    </ErrorBoundary>
  );
}

function PersonalDetailsFlow() {
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute();
  const flow = usePersonalDetails((destination) =>
    router.replace(sipRoute(DESTINATION_ROUTES[destination])),
  );
  const [helpVisible, setHelpVisible] = useState(false);
  const dobRange = getPanDobRange();
  // Past the mandate, back must not reach the amount screen. Without an order
  // ID there is no details page to return to, so Home is the honest exit.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    fallbackHref: href(AppRoute.Home),
  });

  useEffect(() => {
    if (flow.sessionMissing) router.replace(href(AppRoute.SignupVerifyMobile));
    else if (flow.needsMcq)
      router.replace(sipRoute(AppRoute.WealthAdditionalDetailsCompliance));
  }, [flow.needsMcq, flow.sessionMissing, sipRoute]);

  if (flow.initialLoading) {
    return (
      <Page keyboardAware contentClassName="gap-4">
        <CardSkeleton height={5} />
        <CardSkeleton height={9} />
      </Page>
    );
  }
  if (flow.loadError) {
    return (
      <Page keyboardAware>
        <FeedbackState
          actionLabel={flow.blocked ? 'Contact support' : 'Retry'}
          description={flow.loadError}
          title="Couldn't load your KYC requirements"
          onAction={
            flow.retrying
              ? undefined
              : flow.blocked
                ? flow.openHelp
                : () => void flow.retryLoad()
          }
        />
      </Page>
    );
  }

  return (
    <Page keyboardAware contentClassName="gap-6">
      <PageHeader
        pageName="Your details"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
      />

      <Stepper
        currentStep={SIP_SETUP_STEP.personalDetails}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <DetailsIntro
        description="These go on your KYC record exactly as you enter them."
        highlightedText="details"
        icon={UserRoundCheck}
        leadingText="A few personal"
      />

      <View className="w-full gap-6 rounded-small-card border border-border bg-bg-card px-4 py-6">
        {flow.shows.dateOfBirth ? (
          <View className="w-full gap-1">
            <Text className={fieldLabelClass}>
              Date of birth{' '}
              <Text className="font-mulish-bold text-semantic-error">*</Text>
            </Text>
            <DateInput
              defaultValue={flow.dateOfBirth}
              disabled={flow.loading}
              error={flow.fieldErrors.dateOfBirth ?? flow.dateOfBirthRangeError}
              maxDate={dobRange.maxDate}
              minDate={dobRange.minDate}
              shakeSignal={flow.shakeSignal.dateOfBirth}
              onChange={flow.setDateOfBirth}
            />
          </View>
        ) : null}
        {flow.shows.fatherName ? (
          <TextInput
            autoCapitalize="words"
            disabled={flow.loading}
            error={flow.fieldErrors.fatherName}
            label="Father's name"
            required
            shakeSignal={flow.shakeSignal.fatherName}
            value={flow.fatherName}
            onChangeText={flow.setFatherName}
          />
        ) : null}
        {flow.shows.motherName ? (
          <TextInput
            autoCapitalize="words"
            disabled={flow.loading}
            error={flow.fieldErrors.motherName}
            label="Mother's name"
            required
            shakeSignal={flow.shakeSignal.motherName}
            value={flow.motherName}
            onChangeText={flow.setMotherName}
          />
        ) : null}
        {flow.shows.spouseName ? (
          <TextInput
            autoCapitalize="words"
            disabled={flow.loading}
            error={flow.fieldErrors.spouseName}
            label="Spouse's name"
            required
            shakeSignal={flow.shakeSignal.spouseName}
            value={flow.spouseName}
            onChangeText={flow.setSpouseName}
          />
        ) : null}
        {flow.shows.address ? (
          <>
            <TextInput
              autoCapitalize="words"
              disabled={flow.loading}
              error={flow.fieldErrors.address ?? flow.addressError}
              helperText={
                flow.addressCharsDropped
                  ? 'Only letters, numbers, spaces, hyphens, commas and / are allowed'
                  : undefined
              }
              label="Address"
              // Product limit is stricter than the provider's 110-character
              // ceiling, so nothing is cut later without the user seeing it.
              maxLength={flow.addressMaxLength}
              placeholder="Flat 402, Palm Residency, MG Road"
              required
              shakeSignal={flow.shakeSignal.address}
              // Multi-line so a pasted address stays readable; newlines are
              // flattened to spaces on input, and Enter submits rather than
              // inserting a line break.
              multiline
              blurOnSubmit
              returnKeyType="done"
              value={flow.address}
              onBlur={flow.blurAddress}
              onChangeText={flow.setAddress}
            />
            <TextInput
              disabled={flow.loading}
              keyboardType="number-pad"
              label="Pin code"
              error={flow.fieldErrors.pincode}
              maxLength={6}
              required
              shakeSignal={flow.shakeSignal.pincode}
              value={flow.pincode}
              onChangeText={flow.setPincode}
            />
          </>
        ) : null}
        {flow.shows.aadhaarLastFour ? (
          <TextInput
            disabled={flow.loading}
            keyboardType="number-pad"
            label="Last 4 digits of Aadhaar"
            error={flow.fieldErrors.aadhaarLastFour}
            helperText="We never store your full Aadhaar number"
            maxLength={4}
            required
            shakeSignal={flow.shakeSignal.aadhaarLastFour}
            value={flow.aadhaarLastFour}
            onChangeText={flow.setAadhaarLastFour}
          />
        ) : null}
      </View>

      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        Fields marked{' '}
        <Text className="font-mulish-bold text-semantic-error">*</Text> are
        required.
      </Text>

      <PageFooter>
        <View className="w-full gap-4">
          {flow.error ? (
            <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
              {flow.error}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={flow.loading ? 'loading' : 'default'}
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
          screen: 'details_personal',
        }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </Page>
  );
}
