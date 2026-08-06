import { REFERRAL_CODE_MAX_LENGTH } from '@/api/services/rewards';
import { InAppWebView } from '@/components/app/_shared';
import { TrustFooter } from '@/components/app/signup/_shared';
import {
  EnterMobileHeading,
  InviteCard,
  SocialProofStrip,
} from '@/components/app/signup/verify/mobile';
import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { ArrowRight, CircleCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';

interface LegalDoc {
  title: string;
  url: string;
}

const TERMS_DOC: LegalDoc = {
  title: 'Terms & Conditions',
  url: 'https://blinkmoney.in/legal/terms-of-use',
};

const PRIVACY_DOC: LegalDoc = {
  title: 'Privacy Policy',
  url: 'https://blinkmoney.in/legal/privacy-policy',
};

export interface DetectedReferral {
  code: string;
  referredByName: string;
}

export interface MobileInputScreenProps {
  mobile: string;
  consent: boolean;
  canSubmit: boolean;
  error?: string;
  mobileShakeSignal?: number;
  detectedReferral?: DetectedReferral | null;
  referralOpen?: boolean;
  referralCode?: string;
  /** True while the entered referral code is being resolved. */
  referralResolving?: boolean;
  /** True when the code resolved but is not a valid referral. */
  referralInvalid?: boolean;
  /** True when the check itself failed — offer a retry, never call it invalid. */
  referralUnavailable?: boolean;
  loading?: boolean;
  onMobileBlur: () => void;
  onMobileChange: (mobile: string) => void;
  onConsentChange: (checked: boolean) => void;
  onReferralToggle?: () => void;
  onReferralCodeChange?: (code: string) => void;
  onReferralRetry?: () => void;
  onSubmit: () => void;
}

export function MobileInputScreen({
  mobile,
  consent,
  canSubmit,
  error,
  mobileShakeSignal,
  detectedReferral,
  referralOpen = false,
  referralCode = '',
  referralResolving = false,
  referralInvalid = false,
  referralUnavailable = false,
  loading = false,
  onMobileBlur,
  onMobileChange,
  onConsentChange,
  onReferralToggle,
  onReferralCodeChange,
  onReferralRetry,
  onSubmit,
}: MobileInputScreenProps) {
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';
  const digitCount = mobile.replace(/\D/g, '').length;
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);

  const openLegalDoc = useCallback(
    (doc: LegalDoc) => (event: GestureResponderEvent) => {
      event.stopPropagation();
      setLegalDoc(doc);
    },
    [],
  );
  const closeLegalDoc = useCallback(() => setLegalDoc(null), []);

  return (
    <Page keyboardAware>
      <PageHeader logo={true} />
      <View className="w-full gap-6">
        <EnterMobileHeading />
        <View className="w-full gap-2">
          <TextInput
            autoFocus
            error={error}
            disabled={loading}
            className="w-full"
            inputClassName="text-left font-mulish"
            inputMode="numeric"
            keyboardType="phone-pad"
            maxLength={10}
            onBlur={onMobileBlur}
            onChangeText={onMobileChange}
            placeholder="Aadhaar-linked mobile"
            prefix={
              <View className="flex-row items-center justify-center gap-2">
                <Text className="text-center font-mulish text-mobile-body-text font-light leading-[150%] text-text-primary">
                  🇮🇳 +91
                </Text>
                <View className="h-8 w-px bg-border-input"></View>
              </View>
            }
            prefixPosition="inside"
            shakeSignal={mobileShakeSignal}
            suffix={
              <Text className="text-center font-mulish text-mobile-body-text font-light leading-[150%] text-text-secondary">
                {digitCount}/10
              </Text>
            }
            textAlign="left"
            textContentType="telephoneNumber"
            value={mobile}
            type="phone"
          />
          <SocialProofStrip />
        </View>
        <View className="flex w-full flex-col gap-2">
          <View className="flex w-full flex-col gap-1">
            <Pressable
              className="self-start"
              disabled={loading}
              onPress={onReferralToggle}
            >
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-brand-secondary underline underline-offset-2">
                Have a referral code?
              </Text>
            </Pressable>
            {referralOpen ? (
              <TextInput
                autoCapitalize="characters"
                disabled={loading}
                error={
                  referralInvalid
                    ? "This referral code isn't valid."
                    : undefined
                }
                variant={
                  detectedReferral
                    ? 'success'
                    : referralInvalid
                      ? 'error'
                      : referralUnavailable
                        ? 'warning'
                        : undefined
                }
                suffix={
                  detectedReferral ? (
                    <NativeWindLucideIcon
                      className="text-semantic-success"
                      icon={CircleCheck}
                      size={16}
                      strokeWidth={1}
                    />
                  ) : null
                }
                inputClassName="font-mulish text-mobile-body-text leading-[150%]"
                helperText={referralResolving ? 'Checking code…' : undefined}
                maxLength={REFERRAL_CODE_MAX_LENGTH}
                onChangeText={onReferralCodeChange}
                placeholder="Enter referral code"
                value={referralCode}
              />
            ) : null}
            {referralOpen && referralUnavailable && !referralResolving ? (
              <Text className="text-mobile-secondary-text leading-[150%] text-text-secondary">
                Couldn&apos;t check this code.{' '}
                <Text
                  className="font-mulish-bold text-brand-secondary underline"
                  onPress={onReferralRetry}
                >
                  Retry
                </Text>
              </Text>
            ) : null}
          </View>
          {detectedReferral ? (
            <InviteCard referredByName={detectedReferral.referredByName} />
          ) : null}
        </View>
      </View>

      <PageFooter className="gap-4 pt-2">
        <TrustFooter />
        <CheckboxInput
          checked={consent}
          disabled={loading}
          label={
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              I agree to the{' '}
              <Text
                accessibilityRole="link"
                className={`font-mulish-bold text-mobile-secondary-text leading-[150%] text-brand-secondary underline`}
                suppressHighlighting={false}
                onPress={openLegalDoc(TERMS_DOC)}
              >
                Terms &amp; Conditions
              </Text>{' '}
              and{' '}
              <Text
                accessibilityRole="link"
                className={`text-mobile-secondary-text font-bold leading-[150%] text-brand-secondary underline`}
                suppressHighlighting={false}
                onPress={openLegalDoc(PRIVACY_DOC)}
              >
                Privacy Policy
              </Text>
              , and consent to receive relevant marketing and informational
              communications via WhatsApp, RCS, SMS, &amp; email.
            </Text>
          }
          size="md"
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

      <Modal
        animationType="slide"
        presentationStyle="fullScreen"
        visible={legalDoc !== null}
        onRequestClose={closeLegalDoc}
      >
        {legalDoc ? (
          <InAppWebView
            returnParamKeys={[]}
            returnScheme="blinkmoney"
            title={legalDoc.title}
            url={legalDoc.url}
            onComplete={closeLegalDoc}
            onContinueInBrowser={async () => {
              await openSystemBrowser(legalDoc.url);
            }}
            onDismiss={closeLegalDoc}
          />
        ) : null}
      </Modal>
    </Page>
  );
}
