import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { useSignupDraftStore } from '@/store/onboarding';

const subtitleClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

/** Signup — capture the user's name as per Aadhaar, before the intent screen. */
export default function SignupNameScreen() {
  const savedName = useSignupDraftStore((s) => s.aadhaarName);
  const setAadhaarName = useSignupDraftStore((s) => s.setAadhaarName);

  const [value, setValue] = useState(savedName ?? '');
  const [touched, setTouched] = useState(false);

  const trimmed = value.trim();
  const canContinue = trimmed.length >= 2;
  // Only nag once they've typed something too short — an empty field is guided
  // by the disabled CTA, not an error.
  const error =
    touched && trimmed.length > 0 && !canContinue
      ? 'Enter your name as it appears on your Aadhaar'
      : undefined;

  const handleContinue = () => {
    setTouched(true);
    if (!canContinue) return;
    setAadhaarName(trimmed);
    router.push(ROUTES.signupIntent);
  };

  return (
    <Page>
      <PageHeader logo />

      <View className="w-full gap-6">
        <View className="gap-space-8">
          <Text style={textStyleProps(mobileTextStyles.h1)}>
            <Text className="text-text-primary">What&apos;s your </Text>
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
          value={value}
          onBlur={() => setTouched(true)}
          onChangeText={(next) => {
            setTouched(false);
            setValue(next);
          }}
        />
      </View>

      <PageFooter>
        <Button
          icon={ArrowRight}
          size="lg"
          status={canContinue ? 'default' : 'disabled'}
          widthStyle="fill"
          onPress={handleContinue}
        >
          Continue
        </Button>
      </PageFooter>
    </Page>
  );
}
