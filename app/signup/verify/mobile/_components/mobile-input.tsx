import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import { AppButton } from '@/components/ui/button/button';
import { InviteCard } from '@/components/ui/card/invite-card';
import {
  MobileNumberInput,
  sanitizeMobileDigits,
} from '@/components/ui/input/mobile-number-input';
import { AppPage } from '@/components/ui/page/app-page';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { ConsentText } from '@/components/ui/text/consent-text';
import { TextLink } from '@/components/ui/text/text-link';
import { SocialProofRow } from '@/components/ui/trust/social-proof-row';
import { TrustFooter } from '@/components/ui/trust/trust-footer';
import { getErrorMessage } from '@/lib/observability';
import { isMockAuthEnabled } from '@/lib/mock-auth';
import { useAuthStore } from '@/store/auth';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { isValidIndianMobile } from '../../helpers';
import { EnterMobileHeading } from './enter-mobile-heading';

export interface MobileInputProps {
  onSendOtp: (mobile: string) => void;
}

/** BM Design `Enter Mobile No. 25` — `4960:20722`. */
export default function MobileInput({ onSendOtp }: MobileInputProps) {
  const requestOtp = useRequestOtp();
  const setOtpRequest = useAuthStore((s) => s.setOtpRequest);
  const [mobile, setMobile] = useState('');
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const digits = sanitizeMobileDigits(mobile);
  const isValid = isValidIndianMobile(digits);
  const error = useMemo(() => {
    if (submitError) return submitError;
    if (!touched || digits.length === 0) return undefined;
    if (!isValid) return 'Enter a valid 10-digit Indian mobile number';
    return undefined;
  }, [digits.length, isValid, submitError, touched]);

  const submitting = requestOtp.isPending;
  const canSubmit = isValid && consent && !submitting;

  const handleSubmit = async () => {
    setTouched(true);
    setSubmitError(undefined);
    if (!canSubmit) return;

    const identifier = `+91${digits}`;
    const referralCode = referralOpen ? 'ABC123' : undefined;

    if (isMockAuthEnabled()) {
      setOtpRequest({
        requestId: 'mock-request-id',
        identifier,
        channel: 'mobile',
        referralCode: referralCode ?? null,
      });
      onSendOtp(digits);
      return;
    }

    try {
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode,
      });
      if (!response.success) {
        setSubmitError(response.error ?? 'Could not send OTP. Try again.');
        return;
      }
      onSendOtp(digits);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    }
  };

  return (
    <AppPage
      bodyAlign="center"
      contentClassName="gap-space-24"
      footer={
        <>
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
        </>
      }
      header={
        <View className="px-space-16 pb-space-8 pt-space-8">
          <BmHeaderLogo />
        </View>
      }
    >
      <EnterMobileHeading />

      <View className="gap-space-8">
        <MobileNumberInput
          placeholder="aadhar-linked mobile"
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
          <InviteCard code="ABC123" referredByName="Rishabh Roy" />
        ) : null}
      </View>
    </AppPage>
  );
}
