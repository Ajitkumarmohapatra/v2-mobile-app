import { ArrowRight } from 'lucide-react-native';
import { Image, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

import { InviteCard } from './invite-card';
import { SocialProofStrip, TrustHighlights } from './trust-highlights';
import { EnterMobileHeading } from './verify-mobile-copy';

const WORDMARK = require('@/assets/images/bm-logo-wordmark.png');
const INDIA_FLAG = require('@/assets/images/india-flag.png');

export interface DetectedReferral {
  code: string;
  referredByName: string;
}

export interface MobileInputViewProps {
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

const prefixClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

const counterClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const referralLinkClass = textStyleClassName(mobileTextStyles.hyperlink, {
  colorClass: 'text-brand-secondary',
});

const consentLabelClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-primary',
});

const consentLinkClass = `${textStyleClassName(mobileTextStyles.secondary)} font-mulish-bold text-brand-secondary underline`;

export function MobileInputView({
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
}: MobileInputViewProps) {
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';
  const digitCount = mobile.replace(/\D/g, '').length;

  return (
    <Page
      contentClassName="mx-auto w-full max-w-[358px] flex-1 pt-space-8"
      scrollable={false}
    >
      <View className="w-full items-center">
        <Image
          resizeMode="contain"
          source={WORDMARK}
          style={{ width: 207, height: 40 }}
        />
      </View>

      <View className="mt-[44px] w-full gap-space-24">
        <EnterMobileHeading />

        <View className="w-full gap-space-8">
          <TextInput
            autoFocus
            error={error}
            fieldClassName="h-[52px] rounded-[12px]"
            inputClassName="text-left tracking-[1.28px]"
            inputMode="numeric"
            keyboardType="phone-pad"
            maxLength={10}
            onBlur={onMobileBlur}
            onChangeText={onMobileChange}
            placeholder="Aadhaar-linked mobile"
            prefix={
              <View className="flex-row items-center gap-space-4">
                <Image
                  source={INDIA_FLAG}
                  style={{ width: 16, height: 16, borderRadius: 8 }}
                />
                <Text className={prefixClass}>+91</Text>
                <View className="ml-space-4 h-[36px] w-[1px] bg-border-input" />
              </View>
            }
            prefixPosition="inside"
            suffix={<Text className={counterClass}>{digitCount}/10</Text>}
            textAlign="left"
            textContentType="telephoneNumber"
            value={mobile}
            variant="phone"
          />
          <SocialProofStrip />
        </View>

        {detectedReferral ? (
          <InviteCard
            code={detectedReferral.code}
            referredByName={detectedReferral.referredByName}
          />
        ) : referralOpen ? (
          <TextInput
            autoCapitalize="characters"
            label="Referral code"
            onChangeText={onReferralCodeChange}
            placeholder="Enter referral code"
            value={referralCode}
          />
        ) : (
          <Pressable className="self-start" onPress={onReferralToggle}>
            <Text className={referralLinkClass}>Have a referral code?</Text>
          </Pressable>
        )}
      </View>

      <PageFooter className="pt-space-16 pb-space-32">
        <View className="mx-auto w-full max-w-[358px] gap-space-16">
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
        </View>
      </PageFooter>
    </Page>
  );
}
