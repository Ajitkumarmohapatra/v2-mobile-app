import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { Checkbox } from '@/components/ui/input/checkbox';
import { InputField } from '@/components/ui/input/input-field';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { mobileTextStyles, textStyleClassName, useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { validateEmailAddress } from '../../helpers';
import { VerifyEmailHeading } from './verify-email-heading';

export interface EmailInputProps {
  onSendOtp: (email: string) => void;
  isLoading?: boolean;
  initialEmail?: string;
}

/** BM Design Link Email — `4960:23760`. */
export default function EmailInput({
  onSendOtp,
  isLoading = false,
  initialEmail = '',
}: EmailInputProps) {
  const colors = useThemeColors();
  const [email, setEmail] = useState(initialEmail);
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);

  const trimmed = email.trim().toLowerCase();
  const isValid = validateEmailAddress(trimmed);
  const error =
    touched && trimmed.length > 0 && !isValid
      ? 'Enter a valid email address'
      : undefined;

  const canSubmit = useMemo(
    () => isValid && consent && !isLoading,
    [consent, isLoading, isValid],
  );

  return (
    <AppPage
      bodyAlign="center"
      contentClassName="gap-space-24"
      footer={
        <>
          <View className="flex-row items-center justify-center gap-space-4">
            <Ionicons
              color={colors.text.secondary}
              name="shield-checkmark-outline"
              size={16}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              Your data is 100% percent secure
            </Text>
          </View>
          <AppButton
            disabled={!canSubmit}
            loading={isLoading}
            onPress={() => onSendOtp(trimmed)}
          >
            Allow access
          </AppButton>
        </>
      }
      header={<BmNavHeader onHelpPress={() => {}} />}
    >
      <Stepper currentStep={2} totalSteps={7} />

      <View className="gap-space-8">
        <VerifyEmailHeading />
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          SEBI requires us to send your investment statements and alerts via
          email. We don&apos;t read your emails.
        </Text>
      </View>

      <View className="gap-space-16 rounded-small-card bg-bg-card px-space-16 py-space-24">
        <Pressable
          accessibilityRole="button"
          className="h-12 flex-row items-center justify-center gap-space-8 rounded-button bg-bg-elevated"
          onPress={() => {}}
        >
          <Text className="font-mulish-semibold text-[14px] leading-[1.5] text-text-primary">
            Sign in with Google
          </Text>
        </Pressable>

        <View className="flex-row items-center gap-space-16">
          <View className="h-px flex-1 bg-border-subtle" />
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            Or
          </Text>
          <View className="h-px flex-1 bg-border-subtle" />
        </View>

        <InputField
          autoCapitalize="none"
          autoCorrect={false}
          error={error}
          keyboardType="email-address"
          label="Enter email manually"
          placeholder="Enter your email"
          required
          textContentType="emailAddress"
          value={email}
          onBlur={() => setTouched(true)}
          onChangeValue={setEmail}
        />

        <View className="flex-row items-start gap-space-8">
          <Checkbox checked={consent} onCheckedChange={setConsent} />
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-primary',
            })}
          >
            I confirm this is my email and consent to receive communications
            here
          </Text>
        </View>
      </View>

      <View className="flex-row items-center gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <View className="size-8 items-center justify-center rounded-pill bg-bg-elevated">
          <Ionicons
            color={colors.brand.secondary}
            name="location-outline"
            size={18}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-mulish-bold text-[14px] leading-[1.5] text-text-primary">
            Location permission
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            Used for KYC, fraud checks, and to verify service availability in
            your area
          </Text>
        </View>
      </View>
    </AppPage>
  );
}
