import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';

import { DigilockerStepsCard } from '@/components/app/wealth/sip/digilocker/digilocker-steps-card';
import { IdentityShieldIcon } from '@/components/app/wealth/sip/digilocker/identity-shield-icon';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';

export interface DigilockerAuthorizeScreenProps {
  authorised: boolean;
  error?: string;
  loading?: boolean;
  submitLabel?: string;
  onAuthorisedChange: (authorised: boolean) => void;
  onContinue: () => void;
  onHelp: () => void;
}

/** DigiLocker authorize view (`4960:25928`) — consent + continue CTA. */
export function DigilockerAuthorizeScreen({
  authorised,
  error,
  loading = false,
  submitLabel = 'Continue to DigiLocker',
  onAuthorisedChange,
  onContinue,
  onHelp,
}: DigilockerAuthorizeScreenProps) {
  // Past the mandate, back must not reach the amount screen.
  const sipBack = useSipCreationBackNavigation({ lockWhileLoading: true });
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Verification"
        leftContent={
          <IconButton
            variant="back"
            onPress={sipBack.onBack ?? (() => router.back())}
          />
        }
        rightContent={<IconButton variant="help" onPress={onHelp} />}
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
          We&apos;ll do this securely through DigiLocker.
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
                Aadhaar KYC details from DigiLocker for the purpose of opening
                my mutual fund account.
              </Text>
            }
            size="sm"
            disabled={loading}
            onCheckedChange={onAuthorisedChange}
          />
          {error ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-semantic-error',
              })}
            >
              {error}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={loading ? 'loading' : !authorised ? 'disabled' : 'default'}
            onPress={onContinue}
          >
            {submitLabel}
          </Button>
          <View className="flex-row items-center justify-center gap-1">
            <NativeWindLucideIcon
              className="text-brand-decorative"
              icon={ShieldCheck}
              size={16}
              strokeWidth={1.9}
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
