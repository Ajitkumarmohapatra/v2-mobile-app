import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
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
    router.push('/wealth/sip/digilocker/processing' as Href);
  };

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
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
          <AppButton
            size="large"
            disabled={!authorised}
            onPress={handleContinue}
          >
            Continue to DigiLocker
          </AppButton>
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
      }
      header={
        <>
          <PageHeader
            showBack
            title="Verification"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </>
      }
      pinFooter
      scroll
    >
      <Stepper currentStep={6} totalSteps={7} />

      <View className="items-center gap-space-8">
        <IdentityShieldIcon />
        <Text
          className="text-center"
          style={{
            fontFamily: fontFamilies.denton.medium,
            fontSize: 32,
            lineHeight: 38.4,
          }}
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
    </AppPage>
  );
}
