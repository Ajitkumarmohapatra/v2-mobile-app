import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import {
  usePersonalDetails,
  type PersonalDetailsDestination,
} from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

/**
 * Decided by the KYC gate, which the hook reads on its own — finishing these
 * fields never implies KYC is still owed.
 */
const DESTINATION_ROUTES: Record<PersonalDetailsDestination, AppRoute> = {
  kyc: AppRoute.WealthKycDigilocker,
  consent: AppRoute.SipConsent,
};

/**
 * App screen — personal KYC text fields (`4960:25552`).
 * Shown after MCQ additional-details step.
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
      <Page contentClassName="gap-4">
        <CardSkeleton height={5} />
        <CardSkeleton height={9} />
      </Page>
    );
  }
  if (flow.loadError) {
    return (
      <Page>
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
    <Page contentClassName="gap-6">
      <PageHeader
        pageName="Your details"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
      />

      <Stepper currentStep={5} totalSteps={7} />

      <View className="gap-2">
        <PageHeading highlightedText="details" leadingText="A few last" />
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Required by SEBI to create your account
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-primary">
          Required fields are marked with an asterisk{' '}
          <Text className="font-mulish-bold text-semantic-error">*</Text>
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-6">
        {flow.shows.family ? (
          <TextInput
            disabled={flow.loading}
            error={flow.fieldErrors.fatherName}
            label="Father's name"
            required
            shakeSignal={flow.shakeSignal.fatherName}
            value={flow.fatherName}
            onChangeText={flow.setFatherName}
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
        {flow.shows.aadhaar ? (
          <TextInput
            disabled={flow.loading}
            keyboardType="number-pad"
            label="Last 4 digits of Aadhaar"
            error={flow.fieldErrors.aadhaarLastFour}
            maxLength={4}
            required
            shakeSignal={flow.shakeSignal.aadhaarLastFour}
            value={flow.aadhaarLastFour}
            onChangeText={flow.setAadhaarLastFour}
          />
        ) : null}
      </View>

      <PageFooter>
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
