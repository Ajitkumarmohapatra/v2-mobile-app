import { FeedbackState, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { usePersonalDetails } from '@/hooks/wealth/sip/additional-details';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

/**
 * App screen — personal KYC text fields (`4960:25552`).
 * Shown after MCQ additional-details step.
 */
export default function PersonalDetailsScreen() {
  const flow = usePersonalDetails(() => router.push(ROUTES.digilocker));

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
          actionLabel="Retry"
          description="Check your connection and try again."
          title="Couldn't load your KYC requirements"
          onAction={() => void flow.retryLoad()}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Your details"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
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
          <Text className="font-mulish-bold text-semantic-error">*</Text>
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-space-24">
        <TextInput
          label="Father's name"
          required
          value={flow.fatherName}
          onChangeText={flow.setFatherName}
        />
        <TextInput
          label="Address"
          required
          value={flow.address}
          onChangeText={flow.setAddress}
        />
        <TextInput
          keyboardType="number-pad"
          label="Pin code"
          maxLength={6}
          required
          value={flow.pincode}
          onChangeText={flow.setPincode}
        />
        {flow.aadhaarRequired ? (
          <TextInput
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
          status={!flow.canSubmit || flow.loading ? 'disabled' : 'default'}
          onPress={() => void flow.submit()}
        >
          {flow.loading ? 'Saving…' : 'Continue'}
        </Button>
      </PageFooter>
    </Page>
  );
}
