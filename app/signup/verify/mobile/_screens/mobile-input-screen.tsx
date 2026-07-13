import { ArrowRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

import {
  EnterMobileHeading,
  InviteCard,
  SocialProofStrip,
  TrustHighlights,
} from '@/components/app/signup/verify/mobile';

export interface DetectedReferral {
  code: string;
  referredByName: string;
}

export interface MobileInputScreenProps {
  mobile: string;
  consent: boolean;
  error?: string;
  detectedReferral?: DetectedReferral | null;
  referralOpen?: boolean;
  referralCode?: string;
  canSubmit: boolean;
  loading?: boolean;
  onMobileBlur: () => void;
  onMobileChange: (mobile: string) => void;
  onConsentChange: (checked: boolean) => void;
  onReferralToggle?: () => void;
  onReferralCodeChange?: (code: string) => void;
  onSubmit: () => void;
}

const referralLinkClass = textStyleClassName(mobileTextStyles.hyperlink, {
  colorClass: 'text-brand-secondary',
});

const consentLabelClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-primary',
});

const consentLinkClass = `${textStyleClassName(mobileTextStyles.secondary)} font-mulish-bold text-brand-secondary underline`;

export function MobileInputScreen({
  mobile,
  consent,
  error,
  detectedReferral,
  referralOpen = false,
  referralCode = '',
  canSubmit,
  loading = false,
  onMobileBlur,
  onMobileChange,
  onConsentChange,
  onReferralToggle,
  onReferralCodeChange,
  onSubmit,
}: MobileInputScreenProps) {
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';
  const digitCount = mobile.replace(/\D/g, '').length;

  return (
    <Page>
      <PageHeader logo={true} />

      <View className="w-full gap-space-24">
        <EnterMobileHeading />

        <View className="w-full gap-2">
          <TextInput
            autoFocus
            error={error}
            className="w-full"
            inputClassName="text-left text-lg"
            inputMode="numeric"
            keyboardType="phone-pad"
            maxLength={10}
            onBlur={onMobileBlur}
            onChangeText={onMobileChange}
            placeholder="Aadhaar-linked mobile"
            prefix={
              <View className="flex-row items-center gap-2">
                <Text className="text-sm text-text-primary">🇮🇳 +91</Text>
                <View className="h-[24px] w-[1px] bg-border-input" />
              </View>
            }
            prefixPosition="inside"
            suffix={
              <Text className="text-sm text-text-secondary">
                {digitCount}/10
              </Text>
            }
            textAlign="left"
            textContentType="telephoneNumber"
            value={mobile}
            variant="phone"
          />
          <SocialProofStrip />
        </View>
        <View className="flex w-full flex-col gap-2">
          <View className="flex w-full flex-col gap-1">
            <Pressable className="self-start" onPress={onReferralToggle}>
              <Text className={referralLinkClass}>Have a referral code?</Text>
            </Pressable>
            {referralOpen ? (
              <TextInput
                autoCapitalize="characters"

                inputClassName="text-lg"
                onChangeText={onReferralCodeChange}
                placeholder="Enter referral code"
                value={referralCode}
              />
            ) : null}
          </View>
          {detectedReferral ? (
            <InviteCard
              code={detectedReferral.code}
              referredByName={detectedReferral.referredByName}
            />
          ) : null}
        </View>
      </View>

      <PageFooter>
        <TrustHighlights />
        <CheckboxInput
          checked={consent}
          label={
            <Text className={consentLabelClass}>
              I agree to the{' '}
              <Text className={consentLinkClass}>Terms &amp; Conditions</Text>{' '}
              and <Text className={consentLinkClass}>Privacy Policy</Text>, and
              consent to receive relevant marketing and informational
              communications via WhatsApp, RCS, SMS, &amp; email.
            </Text>
          }
          size="sm"
          onCheckedChange={onConsentChange}
        />
        <Button
          icon={ArrowRight}
          size="lg"
          status={buttonStatus}
          widthStyle="fill"
          onPress={onSubmit}
        >
          Send OTP
        </Button>
      </PageFooter>
    </Page>
  );
}
