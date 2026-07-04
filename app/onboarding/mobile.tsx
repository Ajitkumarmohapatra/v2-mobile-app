import { AppButton } from '@/components/ui/AppButton';
import { BmHeaderLogo } from '@/components/ui/BmHeaderLogo';
import { ConsentText } from '@/components/ui/ConsentText';
import { InviteCard } from '@/components/ui/InviteCard';
import {
  MobileNumberInput,
  sanitizeMobileDigits,
} from '@/components/ui/MobileNumberInput';
import { SocialProofRow } from '@/components/ui/SocialProofRow';
import { TextLink } from '@/components/ui/TextLink';
import { TrustFooter } from '@/components/ui/TrustFooter';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function isValidIndianMobile(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

/** BM Design `Enter Mobile Number` — `4960:19840`. */
export default function EnterMobileScreen() {
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const digits = sanitizeMobileDigits(mobile);
  const isValid = isValidIndianMobile(digits);
  const error = useMemo(() => {
    if (!touched || digits.length === 0) return undefined;
    if (!isValid) return 'Enter a valid 10-digit Indian mobile number';
    return undefined;
  }, [digits.length, isValid, touched]);

  const canSubmit = isValid && consent && !submitting;

  const handleSubmit = () => {
    setTouched(true);
    if (!canSubmit) return;

    setSubmitting(true);
    router.push({
      pathname: '/onboarding/otp',
      params: { mobile: digits },
    });
    setSubmitting(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-bg-page"
    >
      <View
        className="flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="grow px-space-16"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-space-24 pb-space-24 pt-space-8">
            <BmHeaderLogo />

            <Text
              className={textStyleClassName(mobileTextStyles.h2, {
                colorClass: 'text-text-heading',
              })}
            >
              Enter aadhar-linked mobile number
            </Text>

            <View className="gap-space-8">
              <MobileNumberInput
                value={mobile}
                onBlur={() => setTouched(true)}
                onChangeValue={setMobile}
                error={error}
              />
              <SocialProofRow />
            </View>

            <View className="gap-space-8">
              <TextLink onPress={() => setReferralOpen((open) => !open)}>
                Have a referral code?
              </TextLink>
              {referralOpen ? (
                <InviteCard
                  code="ABC123"
                  referredByInitial="R"
                  referredByName="Rishabh Roy"
                />
              ) : null}
            </View>
          </View>
        </ScrollView>

        <View className="gap-space-16 px-space-16 pb-space-16 pt-space-8">
          <TrustFooter />
          <ConsentText
            checked={consent}
            onCheckedChange={setConsent}
            onPrivacyPress={() => {}}
            onTermsPress={() => {}}
          />
          <AppButton
            disabled={!canSubmit}
            loading={submitting}
            showTrailingArrow
            size="large"
            onPress={handleSubmit}
          >
            Send OTP
          </AppButton>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
