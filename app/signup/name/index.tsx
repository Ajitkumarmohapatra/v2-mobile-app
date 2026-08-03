import { ArrowRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSignupName } from '@/hooks/signup/name';

const subtitleClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

const FLOW = 'signup_name';

function SignupNameForm() {
  const {
    name,
    error,
    hydrating,
    canContinue,
    loading,
    setName,
    normalizeOnBlur,
    submit,
  } = useSignupName();

  // Nothing is decided until the persisted stores load — showing the form
  // early would flash an empty field at a user whose name we already have.
  if (hydrating) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  return (
    <Page>
      <PageHeader logo />

      <View className="w-full gap-6">
        <View className="gap-space-8">
          <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
            <Text className="text-mobile-body-text leading-[150%] text-text-primary">
              What&apos;s your{' '}
            </Text>
            <Text className="text-brand-secondary">name?</Text>
          </Text>
          <Text className={subtitleClass}>
            Enter it exactly as it appears on your Aadhaar card.
          </Text>
        </View>

        <TextInput
          autoCapitalize="words"
          autoFocus
          error={error}
          label="Full name"
          placeholder="Name as per Aadhaar"
          value={name}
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
