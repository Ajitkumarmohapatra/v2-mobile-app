import {
  FeedbackState,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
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
import { usePersonalDetails } from '@/hooks/wealth/sip/additional-details';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { ADDITIONAL_DETAILS_STEP_ROUTES } from '@/lib/wealth/additional-details-routes';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

const fieldLabelClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

export default function PersonalDetailsScreen() {
  return (
    <ErrorBoundary flow="wealth_additional_details" screen="details_personal">
      <PersonalDetailsFlow />
    </ErrorBoundary>
  );
}

function PersonalDetailsFlow() {
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const flow = usePersonalDetails((destination) =>
    router.replace(sipRoute(ADDITIONAL_DETAILS_STEP_ROUTES[destination])),
  );
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'personal',
  });

  useEffect(() => {
    if (flow.sessionMissing) router.replace(href(AppRoute.SignupVerifyMobile));
  }, [flow.sessionMissing]);

  if (flow.initialLoading) {
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={9} />
      </Page>
    );
  }
  if (flow.loadError) {
    return (
      <Page>
        {flow.loadErrorCause !== undefined && !flow.blocked ? (
          <QueryRecoveryState
            error={flow.loadErrorCause}
            retrying={flow.retrying}
            title="Couldn't load your KYC requirements"
            onRetry={flow.retryLoad}
          />
        ) : (
          <FeedbackState
            actionLabel={flow.blocked ? 'Contact support' : 'Retry'}
            actionDisabled={flow.retrying}
            description={flow.loadError}
            loading={flow.retrying}
            title="Couldn't load your KYC requirements"
            onAction={
              flow.blocked ? flow.openHelp : () => void flow.retryLoad()
            }
          />
        )}
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.PERSONAL_DETAILS}
        pageName="Your details"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
      />

      <View className="gap-2">
        <PageHeading leadingText="A few personal" highlightedText="details" />
        <Text className="font-mulish text-mobile-body-text text-text-secondary">
          These go on your KYC record exactly as you enter them
        </Text>
      </View>

      <View className="w-full gap-6  rounded-xl border border-border bg-bg-card px-4 py-6">
        {flow.shows.fatherName ? (
          <TextInput
            disabled={flow.loading}
            error={flow.fieldErrors.fatherName}
            label="Father's name"
            required
            shakeSignal={flow.shakeSignal.fatherName}
            validation="external"
            value={flow.fatherName}
            variant="kycName"
            onChangeText={flow.setFatherName}
          />
        ) : null}
        {flow.shows.spouseName ? (
          <TextInput
            disabled={flow.loading}
            error={flow.fieldErrors.spouseName}
            label="Spouse's name"
            required
            shakeSignal={flow.shakeSignal.spouseName}
            validation="external"
            value={flow.spouseName}
            variant="kycName"
            onChangeText={flow.setSpouseName}
          />
        ) : null}
        {flow.shows.aadhaarLastFour ? (
          <TextInput
            disabled={flow.loading}
            label="Last 4 digits of Aadhaar"
            error={flow.fieldErrors.aadhaarLastFour}
            helperText="We never store your full Aadhaar number"
            required
            shakeSignal={flow.shakeSignal.aadhaarLastFour}
            validation="external"
            value={flow.aadhaarLastFour}
            variant="aadhaarLastFour"
            onChangeText={flow.setAadhaarLastFour}
          />
        ) : null}
        {flow.shows.address ? (
          <>
            <TextInput
              disabled={flow.loading}
              error={flow.fieldErrors.houseNo}
              label="House / flat no."
              placeholder="Flat 402"
              required
              shakeSignal={flow.shakeSignal.houseNo}
              validation="external"
              value={flow.houseNo}
              variant="address"
              onBlur={flow.blurAddress}
              onChangeText={flow.setHouseNo}
            />
            <TextInput
              disabled={flow.loading}
              error={flow.fieldErrors.line1 ?? flow.addressError}
              label="Address line 1"
              maxLength={flow.addressMaxLength}
              placeholder="Palm Residency, MG Road"
              required
              shakeSignal={flow.shakeSignal.line1}
              validation="external"
              value={flow.addressLine1}
              variant="address"
              onBlur={flow.blurAddress}
              onChangeText={flow.setAddressLine1}
            />
            <TextInput
              disabled={flow.loading}
              error={flow.fieldErrors.line2}
              label="Address line 2"
              maxLength={flow.addressMaxLength}
              placeholder="Landmark, area"
              shakeSignal={flow.shakeSignal.line2}
              validation="external"
              value={flow.addressLine2}
              variant="address"
              onBlur={flow.blurAddress}
              onChangeText={flow.setAddressLine2}
            />
            <TextInput
              disabled={flow.loading}
              error={flow.fieldErrors.pincode}
              label="Pin code"
              required
              shakeSignal={flow.shakeSignal.pincode}
              validation="external"
              value={flow.pincode}
              variant="pincode"
              onChangeText={flow.setPincode}
            />
          </>
        ) : null}
      </View>

      <Text className={fieldLabelClass}>
        By continuing, you confirm the above information is accurate, you’re an
        Indian resident, and you’re not a politically exposed person (PEP) or
        related to one.
      </Text>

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
            status={
              flow.loading
                ? 'loading'
                : flow.actionDisabled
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
