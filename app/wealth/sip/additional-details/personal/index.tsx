import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

const PIN_REGEX = /^[0-9]{6}$/;

/**
 * App screen — personal KYC text fields (`4960:25552`).
 * Shown after MCQ additional-details step.
 */
export default function PersonalDetailsScreen() {
  const [fathersName, setFathersName] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');

  const [touched, setTouched] = useState({
    fathersName: false,
    address: false,
    pinCode: false,
  });

  const fathersNameValid = fathersName.trim().length >= 2;
  const addressValid = address.trim().length >= 5;
  const pinCodeValid = PIN_REGEX.test(pinCode);

  const fathersNameError =
    touched.fathersName && !fathersNameValid
      ? "Enter your father's name"
      : undefined;
  const addressError =
    touched.address && !addressValid ? 'Enter your address' : undefined;
  const pinCodeError =
    touched.pinCode && !pinCodeValid
      ? 'Enter a valid 6-digit pin code'
      : undefined;

  const canContinue = useMemo(
    () => fathersNameValid && addressValid && pinCodeValid,
    [addressValid, fathersNameValid, pinCodeValid],
  );

  const handleContinue = () => {
    if (!canContinue) return;
    router.push(ROUTES.digilocker);
  };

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
          value={fathersName}
          onBlur={() => setTouched((prev) => ({ ...prev, fathersName: true }))}
          onChangeText={setFathersName}
          error={fathersNameError}
        />
        <TextInput
          label="Address"
          required
          value={address}
          onBlur={() => setTouched((prev) => ({ ...prev, address: true }))}
          onChangeText={setAddress}
          error={addressError}
        />
        <TextInput
          keyboardType="number-pad"
          label="Pin code"
          maxLength={6}
          required
          value={pinCode}
          onBlur={() => setTouched((prev) => ({ ...prev, pinCode: true }))}
          onChangeText={(value) =>
            setPinCode(value.replace(/[^0-9]/g, '').slice(0, 6))
          }
          error={pinCodeError}
        />
      </View>

      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          status={!canContinue ? 'disabled' : 'default'}
          onPress={handleContinue}
        >
          Continue
        </Button>
      </PageFooter>
    </Page>
  );
}
