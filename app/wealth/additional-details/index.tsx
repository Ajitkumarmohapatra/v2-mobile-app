import {
  FeedbackState,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { McqFieldGroup } from '@/components/app/wealth/sip/additional-details/mcq-field-group';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { DateInput } from '@/components/ui-v2/date-input';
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
import { getPanDobRange } from '@/lib/utils';
import { ADDITIONAL_DETAILS_STEP_ROUTES } from '@/lib/wealth/additional-details-routes';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

const MARITAL_OPTIONS = [
  { value: 'single' as const, label: 'Single' },
  { value: 'married' as const, label: 'Married' },
];

const fieldLabelClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

/**
 * App screen — personal KYC details (`4960:25552`), the second of the three
 * additional-details steps. Shown after the address step.
 */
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
  const dobRange = getPanDobRange();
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
        {flow.shows.maritalStatus ? (
          <McqFieldGroup
            label="Your marital status"
            error={flow.fieldErrors.maritalStatus}
            options={MARITAL_OPTIONS}
            required
            shakeSignal={flow.shakeSignal.maritalStatus}
            value={flow.maritalStatus}
            disabled={flow.loading}
            onChange={flow.setMaritalStatus}
          />
        ) : null}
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
        {flow.shows.motherName ? (
          <TextInput
            disabled={flow.loading}
            error={flow.fieldErrors.motherName}
            label="Mother's name"
            required
            shakeSignal={flow.shakeSignal.motherName}
            validation="external"
            value={flow.motherName}
            variant="kycName"
            onChangeText={flow.setMotherName}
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
          <SecuredNote>Encrypted and shared only with your RTA</SecuredNote>
        </View>
      </PageFooter>
    </Page>
  );
}
