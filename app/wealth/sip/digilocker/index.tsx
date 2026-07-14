import { ROUTES } from '@/lib/routes';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Stepper } from '@/components/app/signup/_shared';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { mobileTextStyles, textStyleClassName, textStyleProps, useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { DigilockerStepsCard } from './_components/digilocker-steps-card';
import { IdentityShieldIcon } from './_components/identity-shield-icon';

/**
 * App screen — DigiLocker identity verification (`4960:25928`).
 * Shown after personal additional-details step.
 */
export default function DigilockerScreen() {
  const colors = useThemeColors();
  const [authorised, setAuthorised] = useState(false);

  const handleContinue = () => {
    if (!authorised) return;
    router.push(ROUTES.digilockerProcessing);
  };

  return (
    <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Verification"
          leftContent={<IconButton variant="back" onPress={() => router.back()} />}
          rightContent={<IconButton variant="help" onPress={() => {}} />}
        />

      <Stepper currentStep={6} totalSteps={7} />

      <View className="items-center gap-space-8">
        <IdentityShieldIcon />
        <Text
          className="text-center"
          style={textStyleProps(mobileTextStyles.h1)}
        >
          <Text className="text-text-primary">Verify your </Text>
          <Text className="text-brand-secondary">Identity</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
          style={{ textAlign: 'center' }}
        >
          SEBI requires a one-time Aadhaar KYC for mutual fund investments.
          We'll do this securely through DigiLocker.
        </Text>
      </View>

      <DigilockerStepsCard />
    
        <PageFooter>
          <View className="w-full gap-space-16">
          <CheckboxInput
            checked={authorised}
            boxClassName="h-5 w-5 rounded-[4px]"
            label={
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-primary',
                })}
              >
                I authorise Capline Ventures Pvt. Ltd. (BlinkMoney) to fetch my
                Aadhaar KYC details from DigiLocker for the purpose of opening my
                mutual fund account.
              </Text>
            }
            size="sm"
            onCheckedChange={setAuthorised}
          />
          <Button
            size="lg" widthStyle="fill"
            status={!authorised ? 'disabled' : 'default'}
            onPress={handleContinue}
          >
            Continue to DigiLocker
          </Button>
          <View className="flex-row items-center justify-center gap-1">
            <Ionicons
              color={colors.brand.decorative}
              name="shield-checkmark-outline"
              size={16}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              Secured by DigiLocker. Government of India
            </Text>
          </View>
        </View>
        </PageFooter>
      </Page>
  );
}
