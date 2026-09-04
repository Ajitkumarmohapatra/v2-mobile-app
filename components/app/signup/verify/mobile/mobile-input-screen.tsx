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
import {
  TextInput,
  type TextInputHandle,
} from '@/components/ui-v2/input/text-input';
import { useKeyboardTransition } from '@/components/ui-v2/keyboard';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { ArrowRight, CircleCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  error?: string;
  mobileShakeSignal?: number;
  detectedReferral?: DetectedReferral | null;
  /**
   * True when the referral arrived through the invite/install flow rather than
   * the keyboard. The manual CTA and input come off the screen entirely — the
   * code is already held and validated, so asking for it again would be asking
   * the beneficiary to confirm something they never entered.
   */
  referralAutoResolved?: boolean;
  /** Referrer's name for an automatic referral, for the social proof line. */
  autoReferrerName?: string | null;
  referralOpen?: boolean;
  referralCode?: string;
  /** True while the entered referral code is being resolved. */
  referralResolving?: boolean;
  /** True when the code resolved but is not a valid referral. */
  referralInvalid?: boolean;
  /** True when the check itself failed — offer a retry, never call it invalid. */
  referralUnavailable?: boolean;
  /** Bumped to restore field focus after Android system UI closes. */
  mobileFocusSignal?: number;
  loading?: boolean;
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
  error,
  mobileShakeSignal,
  detectedReferral,
  referralAutoResolved = false,
  autoReferrerName = null,
  referralOpen = false,
  referralCode = '',
  referralResolving = false,
  referralInvalid = false,
  referralUnavailable = false,
  mobileFocusSignal = 0,
  loading = false,
  onMobileChange,
  onConsentChange,
  onReferralToggle,
  onReferralCodeChange,
  onReferralRetry,
  onSubmit,
}: MobileInputScreenProps) {
  const digitCount = mobile.replace(/\D/g, '').length;
  // Consent, plus something in the field. A half-typed number still leaves the
  // CTA live on purpose: a greyed-out button is the one state that cannot tell
  // anybody what is missing, and pressing it is how someone asks — the press
  // shakes the field and says so. An empty field has nothing to explain yet,
  // so there it greys out rather than inviting a press that does nothing.
  const buttonStatus = loading
    ? 'loading'
    : consent && digitCount > 0
      ? 'default'
      : 'disabled';
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const mobileRef = useRef<TextInputHandle>(null);
  // The consent copy is the tallest block in the footer. With the keyboard up
  // the footer has a fraction of the room, so the paragraph collapses to a
  // single truncated line and comes back in full the moment the keyboard goes.
  const keyboard = useKeyboardTransition();

  useEffect(() => {
    if (!mobileFocusSignal) return;
    mobileRef.current?.focus();
  }, [mobileFocusSignal]);

  // Submit is the moment a required field is allowed to speak up, so the field
  // runs its own submit pass here rather than the screen restating its rules.
  const handleSubmit = useCallback(() => {
    mobileRef.current?.validate();
    onSubmit();
  }, [onSubmit]);

  const openLegalDoc = useCallback(
    (doc: LegalDoc) => (event: GestureResponderEvent) => {
      event.stopPropagation();
      setLegalDoc(doc);
    },
    [],
  );
  const closeLegalDoc = useCallback(() => setLegalDoc(null), []);

  return (
    <Page>
      <PageHeader logo={true} />
      <View className="w-full gap-6">
        <EnterMobileHeading />
        <View className="w-full gap-2">
          <TextInput
            ref={mobileRef}
            autoFocus
            error={error}
            disabled={loading}
            className="w-full"
            inputClassName="text-left font-mulish py-0"
            onChangeText={onMobileChange}
            placeholder="Aadhaar-linked mobile"
            prefix={
              <View className="flex-row items-center justify-center gap-2">
                <Text className="text-center font-mulish-light text-mobile-body-text leading-[150%] text-text-primary">
                  🇮🇳 +91
                </Text>
                <View className="h-8 w-px bg-border-input"></View>
              </View>
            }
            prefixPosition="inside"
            shakeSignal={mobileShakeSignal}
            suffix={
              <Text className="text-center font-mulish-light text-mobile-body-text leading-[150%] text-text-secondary">
                {digitCount}/10
              </Text>
            }
            required
            showRequiredIndicator={false}
            textAlign="left"
            value={mobile}
            variant="mobile"
          />
          <SocialProofStrip
            referrerName={referralAutoResolved ? autoReferrerName : null}
          />
        </View>
        {referralAutoResolved ? null : (
          <View className="flex w-full flex-col gap-1">
            <View className="flex w-full flex-col gap-1">
              <Pressable
                className="self-start"
                disabled={loading}
                onPress={onReferralToggle}
              >
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-link underline underline-offset-2">
                  Have a referral code?
                </Text>
              </Pressable>
              {referralOpen ? (
                <TextInput
                  disabled={loading}
                  error={
                    referralInvalid
                      ? "This referral code isn't valid."
                      : undefined
                  }
                  tone={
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
                  validation="external"
                  value={referralCode}
                  variant="code"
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
        )}
      </View>

      <PageFooter className="gap-4 pt-2">
        <TrustFooter />
        <CheckboxInput
          checked={consent}
          disabled={loading}
          label={
            <Text
              className={`font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary ${
                keyboard.visible ? 'flex-1' : ''
              }`}
              numberOfLines={keyboard.visible ? 1 : undefined}
            >
              I agree to the{' '}
              <Text
                accessibilityRole="link"
                className={`font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-link underline`}
                suppressHighlighting={false}
                onPress={openLegalDoc(TERMS_DOC)}
              >
                Terms &amp; Conditions
              </Text>{' '}
              and{' '}
              <Text
                accessibilityRole="link"
                className={`font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-link underline`}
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
          onPress={handleSubmit}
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
