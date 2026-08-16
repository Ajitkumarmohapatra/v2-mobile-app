import { QueryRecoveryState } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useSignupName } from '@/hooks/signup/name';
import { FAQPage } from '@/lib/faq';
import { ArrowRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

const subtitleClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

const FLOW = 'signup_name';

function SignupNameForm() {
  // Mobile is already verified by the time this step renders, so there is
  // nowhere to go back to — but back must not close the app either.
  useScreenBackHandler(null);

  const {
    name,
    error,
    hydrating,
    canContinue,
    loading,
    gateErrorCause,
    gateRetrying,
    retryGate,
    setName,
    normalizeOnBlur,
    submit,
  } = useSignupName();

  // Nothing is decided until the persisted stores load — showing the form
  // early would flash an empty field at a user whose name we already have.
  if (hydrating) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  if (gateErrorCause !== undefined) {
    return (
      <Page contentClassName="justify-center">
        <PageHeader faqPage={FAQPage.SIGNUP_NAME} logo />
        <QueryRecoveryState
          error={gateErrorCause}
          retrying={gateRetrying}
          title="Couldn't check your signup progress"
          onRetry={retryGate}
        />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader faqPage={FAQPage.SIGNUP_NAME} logo />

      <View className="w-full gap-6">
        <View className="gap-2">
          <PageHeading highlightedText="name?" leadingText="What's your" />
          <Text className={subtitleClass}>
            Enter it exactly as it appears on your Aadhaar card.
          </Text>
        </View>

        <TextInput
          autoFocus
          error={error}
          label="Full name"
          placeholder="Name as per Aadhaar"
          validation="external"
          value={name}
          variant="fullName"
          onBlur={normalizeOnBlur}
          onChangeText={setName}
        />
      </View>

      <PageFooter>
        <Button
          icon={ArrowRight}
          size="lg"
          status={loading ? 'loading' : canContinue ? 'default' : 'disabled'}
          widthStyle="fill"
          onPress={submit}
        >
          Continue
        </Button>
      </PageFooter>
    </Page>
  );
}

export default function SignupNameScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="name">
      <SignupNameForm />
    </ErrorBoundary>
  );
}
