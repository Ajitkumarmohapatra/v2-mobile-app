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
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { usePersonalDetails } from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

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
  const flow = usePersonalDetails(() =>
    router.replace(sipRoute(AppRoute.WealthKycDigilocker)),
  );
  const [helpVisible, setHelpVisible] = useState(false);
  // Past the mandate, back must not reach the amount screen.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
  });

  useEffect(() => {
    if (flow.sessionMissing) router.replace(href(AppRoute.SignupVerifyMobile));
    else if (flow.needsMcq)
      router.replace(sipRoute(AppRoute.WealthAdditionalDetailsCompliance));
  }, [flow.needsMcq, flow.sessionMissing, sipRoute]);

  if (flow.initialLoading) {
    return (
      <Page contentClassName="gap-space-16">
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
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Your details"
        leftContent={
          <IconButton
            variant="back"
            onPress={sipBack.onBack ?? (() => router.back())}
          />
        }
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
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
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-primary',
          })}
        >
          Required fields are marked with an asterisk{' '}
          <Text className="font-helvetica-bold text-semantic-error">*</Text>
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-space-24">
        {flow.shows.family ? (
          <TextInput
            disabled={flow.loading}
            label="Father's name"
            required
            value={flow.fatherName}
            onChangeText={flow.setFatherName}
          />
        ) : null}
        {flow.shows.address ? (
          <>
            <TextInput
              autoCapitalize="words"
              disabled={flow.loading}
              error={flow.addressError}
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
              maxLength={6}
              required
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
            maxLength={4}
            required
            value={flow.aadhaarLastFour}
            onChangeText={flow.setAadhaarLastFour}
          />
        ) : null}
      </View>

      <PageFooter>
        {flow.error ? (
          <Text className="text-semantic-error">{flow.error}</Text>
        ) : null}
        <Button
          size="lg"
          widthStyle="fill"
          status={
            flow.loading ? 'loading' : !flow.canSubmit ? 'disabled' : 'default'
          }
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
