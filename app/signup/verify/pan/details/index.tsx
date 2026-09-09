import { IconButton, IconButtonSpacer } from '@/components/app/_shared';
import { Toast } from '@/components/app/signup/_shared';
import { PanAlreadyInUsePopup } from '@/components/app/signup/pan/pan-already-in-use-popup';
import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '@/components/app/signup/pan/pan-details-heading';
import { PanIdentityDrawer } from '@/components/app/signup/pan/pan-identity-drawer';
import { PanNotFoundPopup } from '@/components/app/signup/pan/pan-not-found-popup';
import { PanErrorScreen } from '@/components/app/signup/verify/pan/details/error-screen';
import { PanFetchingScreen } from '@/components/app/signup/verify/pan/details/fetching-screen';
import { PanVerifiedScreen } from '@/components/app/signup/verify/pan/details/verified-screen';
import { PanVerificationDowntimeScreen } from '@/components/app/wealth/pan-verification-downtime-screen';
import { Button } from '@/components/ui-v2/button';
import { DateInput } from '@/components/ui-v2/date-input';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  TextInput,
  type TextInputHandle,
} from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { usePanDetails } from '@/hooks/signup/verify/pan/details';
import { FAQPage } from '@/lib/faq';
import { formatDobDisplay } from '@/lib/kyc/kyc-preview-data';
import { openSupportEmail } from '@/lib/support';
import { getPanDobRange } from '@/lib/utils';
import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useRef } from 'react';
import { Text, View } from 'react-native';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  'pan-only': "Enter your PAN and we'll fetch your name and date of birth.",
  manual: "Enter your PAN details below and we'll verify them for you.",
  confirm: 'Quick check before we move ahead.',
  recheck: 'Please check the details below and try again.',
  complete:
    'Your PAN is verified. We just need your name exactly as it appears on it.',
};

const fieldLabelClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';
const requiredMarkClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] font-mulish-bold text-semantic-error';

export default function PanDetailsScreen() {
  return (
    <ErrorBoundary flow="signup_pan" screen="pan_details">
      <PanDetailsScreenBody />
    </ErrorBoundary>
  );
}

function PanDetailsScreenBody() {
  const pan = usePanDetails();
  const dobRange = getPanDobRange();
  // Fetching resolves itself and verified routes forward on its own, so Back
  // belongs to the states the user is actually waiting on.
  const canLeave =
    pan.step === 'form' ||
    pan.step === 'error' ||
    pan.step === 'downtime' ||
    pan.step === 'failed';
  const { onBack } = useScreenBack(canLeave ? pan.backRoute : null);
  const backContent = onBack ? (
    <IconButton variant="back" onPress={onBack} />
  ) : (
    <IconButtonSpacer />
  );

  const nameRef = useRef<TextInputHandle>(null);
  const focusName = useCallback(() => nameRef.current?.focus(), []);

  if (pan.step === 'fetching') {
    return <PanFetchingScreen phase={pan.fetchPhase} />;
  }
  if (pan.step === 'downtime') {
    return (
      <PanVerificationDowntimeScreen
        header={
          <PageHeader faqPage={FAQPage.SIGNUP_PAN} leftContent={backContent} />
        }
        retrying={pan.retrying}
        onContactSupport={() =>
          openSupportEmail({ flow: 'signup_pan', screen: 'pan_downtime' })
        }
        onRetry={() => void pan.retryDowntime()}
      />
    );
  }
  if (pan.step === 'error') {
    return (
      <PanErrorScreen
        message={pan.loadError ?? "We couldn't load your PAN details."}
        retrying={pan.retrying}
        onBack={onBack}
        onRetry={pan.retryLoad}
      />
    );
  }
  if (pan.step === 'failed') {
    return (
      <PanErrorScreen
        title="PAN verification unsuccessful"
        message={pan.loadError ?? "We couldn't verify your PAN."}
        actionLabel="Contact support"
        retrying={false}
        onBack={onBack}
        onRetry={() =>
          openSupportEmail({ flow: 'signup_pan', screen: 'pan_details' })
        }
      />
    );
  }
  if (pan.step === 'verified') {
    return <PanVerifiedScreen route={pan.verifiedRoute} />;
  }

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.SIGNUP_PAN}
          pageName={'Verify Identity'}
          leftContent={backContent}
        />

        <View className="gap-2">
          <PanDetailsHeading variant={pan.variant} />
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            {SUBTITLE[pan.variant]}
          </Text>
        </View>
        {pan.panVisible ? (
          <TextInput
            error={pan.panError}
            label="PAN"
            required
            disabled={pan.submitting || !pan.panEditable}
            validation="external"
            variant="pan"
            value={pan.pan}
            onBlur={pan.onPanBlur}
            onChangeText={pan.setPanValue}
            onSubmitEditing={
              pan.formMode === 'pan-only' ? pan.handleContinue : focusName
            }
            placeholder="ABCDE1234F"
            shakeSignal={pan.panShakeSignal}
          />
        ) : null}

        {pan.formMode !== 'pan-only' ? (
          <>
            <TextInput
              ref={nameRef}
              autoFocus={!pan.panEditable}
              error={pan.nameError}
              label="Full name"
              required
              disabled={pan.submitting}
              validation="external"
              variant="fullName"
              value={pan.fullName}
              onChangeText={pan.setNameValue}
              placeholder="Name as per PAN card"
              shakeSignal={pan.nameShakeSignal}
            />

            <View className="gap-1">
              <Text className={fieldLabelClass}>
                Date of birth <Text className={requiredMarkClass}>*</Text>
              </Text>
              <DateInput
                key={pan.formMode}
                defaultValue={pan.defaultDob}
                disabled={pan.submitting}
                error={pan.dobError}
                maxDate={dobRange.maxDate}
                minDate={dobRange.minDate}
                shakeSignal={pan.dobShakeSignal}
                onChange={pan.onDobChange}
              />
            </View>
          </>
        ) : null}

        <PageFooter>
          <View className="w-full gap-2">
            {pan.submitError ? (
              <Toast
                description={pan.submitError.message}
                title={pan.submitError.title}
                variant="error"
              />
            ) : null}
            <View className="flex-row items-center justify-center gap-1">
              <NativeWindLucideIcon
                className="text-brand-secondary"
                icon={ShieldCheck}
                size={16}
              />
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                Read-only KYC check · Capline Ventures Pvt. Ltd. ·
                <Text className="font-mulish">ARN: 330047</Text>
              </Text>
            </View>
            <Button
              size="lg"
              widthStyle="fill"
              status={pan.submitting ? 'loading' : 'default'}
              onPress={pan.handleContinue}
            >
              {pan.ctaLabel}
            </Button>
          </View>
        </PageFooter>
      </Page>

      <PanAlreadyInUsePopup
        linkedPhone={pan.linkedPhone}
        visible={pan.panInUseVisible}
        onChangePan={pan.dismissPanInUse}
      />
      <PanIdentityDrawer
        open={pan.identityConfirmationVisible}
        pan={pan.pan}
        fullName={pan.fullName}
        dateOfBirth={formatDobDisplay(pan.defaultDob)}
        submitting={pan.submitting}
        onConfirm={pan.handleContinue}
        onReject={pan.rejectIdentity}
      />
      <PanNotFoundPopup
        visible={pan.panNotFoundVisible}
        onRecheckPan={pan.dismissPanNotFound}
      />
    </>
  );
}
