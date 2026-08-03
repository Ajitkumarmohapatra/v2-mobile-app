import { IconButton, IconButtonSpacer } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { PanAlreadyInUsePopup } from '@/components/app/signup/pan/pan-already-in-use-popup';
import { PanNotFoundPopup } from '@/components/app/signup/pan/pan-not-found-popup';
import { Button } from '@/components/ui-v2/button';
import { DateInput } from '@/components/ui-v2/date-input';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { usePanDetails } from '@/hooks/signup/verify/pan/details';
import { ArrowRight, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '@/components/app/signup/pan/pan-details-heading';

import { PanErrorScreen } from '@/components/app/signup/verify/pan/details/error-screen';
import { PanFetchingScreen } from '@/components/app/signup/verify/pan/details/fetching-screen';
import { PanVerifiedScreen } from '@/components/app/signup/verify/pan/details/verified-screen';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  enter: 'We need a few details to verify your KYC',
  manual:
    "We couldn't fetch your PAN details from your number. Please enter them below to continue.",
  confirm: 'Quick check before we move ahead.',
};

const fieldLabelClass =
  'font-helvetica text-mobile-secondary-text leading-[12px] font-helvetica-bold text-text-primary';
const requiredMarkClass =
  'font-helvetica text-mobile-tertiary-text leading-[10px] font-helvetica-bold text-semantic-error';

export default function PanDetailsScreen() {
  return (
    <ErrorBoundary flow="signup_pan" screen="pan_details">
      <PanDetailsScreenBody />
    </ErrorBoundary>
  );
}

function PanDetailsScreenBody() {
  const pan = usePanDetails();
  // No back destination: the gate only lands a user here when PAN is the step
  // they still owe us, and every screen behind it — intent, the amount screen,
  // Home — bounces straight back to this one. A Back control here could only
  // flicker through a redirect. Registered above the sub-state returns so the
  // hardware button behaves the same on every one of them.
  useScreenBack(null);

  if (pan.step === 'fetching') return <PanFetchingScreen />;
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
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName={pan.variant === 'confirm' ? 'Verify' : 'Enter PAN'}
          leftContent={<IconButtonSpacer />}
          rightContent={<IconButton variant="help" onPress={pan.openHelp} />}
        />

        <Stepper currentStep={1} totalSteps={7} />

        <View className="gap-space-8">
          <PanDetailsHeading variant={pan.variant} />
          <Text className="font-helvetica text-mobile-body-text leading-[125%] text-text-secondary">
            {SUBTITLE[pan.variant]}
          </Text>
        </View>

        <TextInput
          autoCapitalize="characters"
          error={pan.panError}
          label="PAN"
          required
          disabled={pan.submitting}
          variant="pan"
          value={pan.pan}
          onBlur={pan.onPanBlur}
          onChangeText={pan.setPanValue}
        />

        <TextInput
          error={pan.nameError}
          label="Full name"
          required
          disabled={pan.submitting}
          value={pan.fullName}
          onChangeText={pan.setNameValue}
        />

        <View className="gap-space-4">
          <Text className={fieldLabelClass}>
            Date of birth <Text className={requiredMarkClass}>*</Text>
          </Text>
          <DateInput
            defaultValue={pan.defaultDob}
            disabled={pan.submitting}
            error={pan.dobError}
            onChange={pan.onDobChange}
          />
        </View>

        <PageFooter>
          <View className="w-full gap-space-16">
            {pan.submitError ? (
              <Text
                className={
                  'text-center font-helvetica text-mobile-secondary-text leading-[12px] text-semantic-error'
                }
              >
                {pan.submitError}
              </Text>
            ) : null}
            <Button
              icon={pan.variant === 'enter' ? ArrowRight : undefined}
              size="lg"
              widthStyle="fill"
              status={
                pan.submitting
                  ? 'loading'
                  : !pan.canSubmit
                    ? 'disabled'
                    : 'default'
              }
              onPress={pan.handleContinue}
            >
              Verify PAN
            </Button>
            <View className="flex-row items-center justify-center gap-space-4">
              <NativeWindLucideIcon
                className="text-brand-secondary"
                icon={ShieldCheck}
                size={16}
              />
              <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-text-secondary">
                Read-only KYC check · Capline Ventures · ARN{' '}
                <Text className="font-mono">330047</Text>
              </Text>
            </View>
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
