import { ArrowRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

import { InviteCard } from './invite-card';
import { SocialProofStrip, TrustHighlights } from './trust-highlights';
import { EnterMobileHeading } from './verify-mobile-copy';

export interface DetectedReferral {
  code: string;
  referredByName: string;
}

export interface MobileInputViewProps {
  mobile: string;
  consent: boolean;
  error?: string;
  detectedReferral?: DetectedReferral | null;
  canSubmit: boolean;
  loading?: boolean;
  onMobileBlur: () => void;
  onMobileChange: (mobile: string) => void;
  onConsentChange: (checked: boolean) => void;
  onSubmit: () => void;
}

const prefixClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

const consentLabelClass = textStyleClassName(mobileTextStyles.tertiary, {
  colorClass: 'text-text-secondary',
});

export function MobileInputView({
  mobile,
  consent,
  error,
  detectedReferral,
  canSubmit,
  loading = false,
  onMobileBlur,
  onMobileChange,
  onConsentChange,
  onSubmit,
}: MobileInputViewProps) {
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page
      className="mx-auto w-full max-w-[390px]"
      contentClassName="flex-grow gap-space-24 px-space-16 py-space-24"
    >
      <PageHeader logo />

      <View className="w-full gap-space-24">
        <EnterMobileHeading />

        <View className="w-full gap-space-8">
          <TextInput
            autoFocus
            error={error}
            inputMode="numeric"
            keyboardType="phone-pad"
            label="Aadhaar-linked mobile number"
            maxLength={10}
            onBlur={onMobileBlur}
            onChangeText={onMobileChange}
            placeholder="93528 12654"
            prefix={<Text className={prefixClass}>+91</Text>}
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
        ) : null}
      </View>

      <PageFooter className="gap-space-16">
        <TrustHighlights />
        <CheckboxInput
          checked={consent}
          label={
            <Text className={consentLabelClass}>
              I agree to BlinkMoney&apos;s terms, privacy policy and consent to
              receive OTP for account verification.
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
