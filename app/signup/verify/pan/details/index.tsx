import { IconButtonSpacer } from '@/components/app/_shared';
import { Toast } from '@/components/app/signup/_shared';
import { PanAlreadyInUsePopup } from '@/components/app/signup/pan/pan-already-in-use-popup';
import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '@/components/app/signup/pan/pan-details-heading';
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
import { openSupportEmail } from '@/lib/support';
import { getPanDobRange } from '@/lib/utils';
import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useRef } from 'react';
import { Text, View } from 'react-native';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  // The automatic lookup is a convenience, not a promise: it runs off the name
  // and mobile already on file and often has nothing to return. Reporting that
  // as a failure blames the user for a backdoor check they never asked for, so
  // this reads as the normal way in — which, for most people, it is.
  manual: "Enter your PAN details below and we'll verify them for you.",
  confirm: 'Quick check before we move ahead.',
  // The marked field says what failed; this only says what to do about it, so
  // the two never repeat each other.
  recheck: 'Please check the details below and try again.',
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
  useScreenBack(null);

  // Return on the PAN hands over to the name without closing the keyboard.
  const nameRef = useRef<TextInputHandle>(null);
  const focusName = useCallback(() => nameRef.current?.focus(), []);

  if (pan.step === 'fetching') {
    return <PanFetchingScreen phase={pan.fetchPhase} />;
  }
  if (pan.step === 'downtime') {
    return (
      <PanVerificationDowntimeScreen
        header={<PageHeader faqPage={FAQPage.SIGNUP_PAN} />}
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
        onRetry={pan.retryLoad}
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
          leftContent={<IconButtonSpacer />}
        />

        <View className="gap-2">
          <PanDetailsHeading variant={pan.variant} />
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            {SUBTITLE[pan.variant]}
          </Text>
        </View>

        <TextInput
          error={pan.panError}
          label="PAN"
          required
          disabled={pan.submitting}
          validation="external"
          variant="pan"
          value={pan.pan}
          onBlur={pan.onPanBlur}
          onChangeText={pan.setPanValue}
          onSubmitEditing={focusName}
          placeholder="ABCDE1234F"
          shakeSignal={pan.panShakeSignal}
        />

        <TextInput
          ref={nameRef}
          error={pan.nameError}
          label="Full name"
          required
          disabled={pan.submitting}
          validation="external"
          variant="fullName"
          value={pan.fullName}
          onChangeText={pan.setNameValue}
          placeholder="Name as per aadhaar card"
          shakeSignal={pan.nameShakeSignal}
        />

        <View className="gap-1">
          <Text className={fieldLabelClass}>
            Date of birth <Text className={requiredMarkClass}>*</Text>
          </Text>
          <DateInput
            defaultValue={pan.defaultDob}
            disabled={pan.submitting}
            error={pan.dobError}
            maxDate={dobRange.maxDate}
            minDate={dobRange.minDate}
            shakeSignal={pan.dobShakeSignal}
            onChange={pan.onDobChange}
          />
        </View>

        <PageFooter>
          <View className="w-full gap-2">
            {/* Only for failures no input owns — an expired session, a slow
                third party, a rate-limit cooldown. Anything the user can fix is
                stated under the PAN, name or date of birth it belongs to, and
                never here as well. */}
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
              Verify PAN
            </Button>
          </View>
        </PageFooter>
      </Page>

      <PanAlreadyInUsePopup
        linkedPhone={pan.linkedPhone}
        visible={pan.panInUseVisible}
        onChangePan={pan.dismissPanInUse}
      />
      <PanNotFoundPopup
        visible={pan.panNotFoundVisible}
        onRecheckPan={pan.dismissPanNotFound}
      />
    </>
  );
}
