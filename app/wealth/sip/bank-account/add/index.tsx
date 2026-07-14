import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { AddBankChoiceDrawer } from '@/components/app/wealth/sip/bank-account/add/add-bank-choice-drawer';

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/**
 * App screen — manual bank account entry (`5674:20407`).
 * Reached from the "Enter manually" CTA on the select-bank drawer.
 */
export default function AddBankScreen() {
  const colors = useThemeColors();

  const [choiceVisible, setChoiceVisible] = useState(true);
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [reAccountNumber, setReAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');

  const [touched, setTouched] = useState({
    holderName: false,
    accountNumber: false,
    reAccountNumber: false,
    ifsc: false,
  });

  const accountValid = accountNumber.length >= 9 && accountNumber.length <= 18;

  const holderNameError =
    touched.holderName && holderName.trim().length < 2
      ? 'Enter the account holder name'
      : undefined;
  const accountNumberError =
    touched.accountNumber && !accountValid
      ? 'Enter a valid account number'
      : undefined;
  const reAccountNumberError =
    touched.reAccountNumber && reAccountNumber !== accountNumber
      ? 'Account numbers do not match'
      : undefined;
  const ifscError =
    touched.ifsc && !IFSC_REGEX.test(ifsc)
      ? 'Enter a valid IFSC code'
      : undefined;

  const canSubmit = useMemo(
    () =>
      holderName.trim().length >= 2 &&
      accountValid &&
      reAccountNumber === accountNumber &&
      IFSC_REGEX.test(ifsc),
    [holderName, accountValid, reAccountNumber, accountNumber, ifsc],
  );

  const handleConfirm = () => {
    if (!canSubmit) return;
    router.replace({
      pathname: '/wealth/sip/bank-account/accounts',
      params: {
        holderName: holderName.trim(),
        lastFour: accountNumber.slice(-4),
        ifsc,
      },
    } as Href);
  };

  const handleFetchUpi = () => {
    // TODO: wire the UPI auto-fetch flow when its design is available.
    setChoiceVisible(false);
  };

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Add bank"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={<IconButton variant="help" onPress={() => {}} />}
        />

        <Stepper currentStep={3} totalSteps={7} />

        <View className="gap-space-8">
          <Text style={textStyleProps(mobileTextStyles.h1)}>
            <Text className="text-text-primary">Enter your </Text>
            <Text className="text-brand-secondary">bank details</Text>
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-primary',
            })}
          >
            Mandated by SEBI to re-confirm details of the account holder
          </Text>
        </View>

        <View className="w-full gap-space-24 rounded-small-card border border-border bg-bg-card px-space-16 py-space-24">
          <TextInput
            label="Account holder name (As per your Aadhaar card)"
            required
            value={holderName}
            onBlur={() => setTouched((prev) => ({ ...prev, holderName: true }))}
            onChangeText={setHolderName}
            error={holderNameError}
          />
          <TextInput
            keyboardType="number-pad"
            label="Account number"
            required
            value={accountNumber}
            onBlur={() =>
              setTouched((prev) => ({ ...prev, accountNumber: true }))
            }
            onChangeText={(value) =>
              setAccountNumber(value.replace(/[^0-9]/g, ''))
            }
            error={accountNumberError}
          />
          <TextInput
            keyboardType="number-pad"
            label="RE-enter account number"
            required
            value={reAccountNumber}
            onBlur={() =>
              setTouched((prev) => ({ ...prev, reAccountNumber: true }))
            }
            onChangeText={(value) =>
              setReAccountNumber(value.replace(/[^0-9]/g, ''))
            }
            error={reAccountNumberError}
          />
          <TextInput
            autoCapitalize="characters"
            label="IFSC Code (Format: ABCD0123456)"
            required
            value={ifsc}
            onBlur={() => setTouched((prev) => ({ ...prev, ifsc: true }))}
            onChangeText={(value) =>
              setIfsc(value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
            }
            error={ifscError}
          />
        </View>

        <PageFooter>
          <View className="w-full gap-space-16">
            <View className="flex-row items-center justify-center gap-space-4">
              <Ionicons
                color={colors.brand.secondary}
                name="shield-checkmark"
                size={16}
              />
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Encrypted end-to-end. We never store your full account number.
              </Text>
            </View>
            <Button
              size="lg"
              widthStyle="fill"
              status={!canSubmit ? 'disabled' : 'default'}
              onPress={handleConfirm}
            >
              Confirm details
            </Button>
          </View>
        </PageFooter>
      </Page>

      <AddBankChoiceDrawer
        visible={choiceVisible}
        onEnterManually={() => setChoiceVisible(false)}
        onFetchUpi={handleFetchUpi}
      />
    </>
  );
}
