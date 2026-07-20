import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { PanAlreadyInUsePopup } from '@/components/app/signup/pan/pan-already-in-use-popup';
import { PanNotFoundPopup } from '@/components/app/signup/pan/pan-not-found-popup';
import { Under18Popup } from '@/components/app/signup/pan/under-18-popup';
import { Button } from '@/components/ui-v2/button';
import { DateInput } from '@/components/ui-v2/date-input';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { usePanDetails } from '@/hooks/signup/verify/pan/details';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { ArrowRight, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import {
  PanDetailsHeading,
  type PanDetailsHeadingVariant,
} from '@/components/app/signup/pan/pan-details-heading';

import { PanErrorScreen } from './_screens/error-screen';
import { PanFetchingScreen } from './_screens/fetching-screen';
import { PanVerifiedScreen } from './_screens/verified-screen';

const SUBTITLE: Record<PanDetailsHeadingVariant, string> = {
  enter: 'We need a few details to verify your KYC',
  manual:
    "We couldn't fetch your PAN details from your number. Please enter them below to continue.",
  confirm: 'Quick check before we move ahead.',
};

const fieldLabelClass = `${textStyleClassName(mobileTextStyles.secondary)} font-mulish-bold text-text-primary`;
const requiredMarkClass = `${textStyleClassName(mobileTextStyles.tertiary)} font-mulish-bold text-semantic-error`;

/**
 * PAN identity — one route, state-driven. All logic in usePanDetails; this
 * renders the fetch/verified interstitials and the entry form.
 */
export default function PanDetailsScreen() {
  return (
    <ErrorBoundary flow="signup_pan" screen="pan_details">
      <PanDetailsScreenBody />
    </ErrorBoundary>
  );
}

function PanDetailsScreenBody() {
  const pan = usePanDetails();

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
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={<IconButton variant="help" onPress={pan.openHelp} />}
        />

        <Stepper currentStep={1} totalSteps={7} />

        <View className="gap-space-8">
          <PanDetailsHeading variant={pan.variant} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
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
                className={`${textStyleClassName(mobileTextStyles.secondary)} text-center text-semantic-error`}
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
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Read-only KYC check · Capline Ventures · ARN 330047
              </Text>
            </View>
          </View>
        </PageFooter>
      </Page>

      <Under18Popup visible={pan.under18Visible} />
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
