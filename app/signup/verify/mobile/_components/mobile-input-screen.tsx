import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import {
  MobileNumberInput,
  sanitizeMobileDigits,
} from '@/components/ui/input/mobile-number-input';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { SocialProofRow } from '@/components/ui/trust/social-proof-row';
import { getErrorMessage } from '@/lib/observability';
import { isMockAuthEnabled } from '@/lib/mock-auth';
import { useAuthStore } from '@/store/auth';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { isValidIndianMobile } from '../../helpers';
import { EnterMobileFooter } from './enter-mobile-footer';
import { EnterMobileHeading } from './enter-mobile-heading';
import { EnterMobilePage } from './enter-mobile-page';
import { InviteCard } from './invite-card';

const MOCK_REFERRAL_CODE = 'ABC123';
const MOCK_REFERRER = 'Rishabh Roy';

interface DetectedReferral {
  code: string;
  referredByName: string;
}

/**
 * MOCK referral lookup — there is no referral-by-number endpoint yet. Numbers
 * listed here are treated as "already referred" and auto-show the referral card;
 * every other number shows no referral card (referrals are detected, never typed).
 * Swap this for a real API (e.g. `useCheckReferral(number)`) later.
 */
const MOCK_REFERRED_NUMBERS: Record<string, DetectedReferral> = {
  '9352801265': { code: MOCK_REFERRAL_CODE, referredByName: MOCK_REFERRER },
};

function detectReferralByNumber(digits: string): DetectedReferral | null {
  return MOCK_REFERRED_NUMBERS[digits] ?? null;
}

export interface MobileInputScreenProps {
  onSendOtp: (mobile: string) => void;
}

/**
 * App screen — Enter Mobile No. 28 (`5298:23438`).
 * The referral card (`5298:23441`) is auto-detected from the number — no manual
 * entry. It appears only when the number is tied to a referral.
 */
export default function MobileInputScreen({ onSendOtp }: MobileInputScreenProps) {
  const requestOtp = useRequestOtp();
  const setOtpRequest = useAuthStore((s) => s.setOtpRequest);
  const [mobile, setMobile] = useState('');
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const digits = sanitizeMobileDigits(mobile);
  const isValid = isValidIndianMobile(digits);

  const error = useMemo(() => {
    if (submitError) return submitError;
    if (!touched || digits.length === 0) return undefined;
    if (!isValid) return 'Enter a valid 10-digit Indian mobile number';
    return undefined;
  }, [digits.length, isValid, submitError, touched]);

  // Referral is auto-detected from the number — never entered by the user.
  const detected = useMemo(
    () => (isValid ? detectReferralByNumber(digits) : null),
    [digits, isValid],
  );

  const submitting = requestOtp.isPending;
  const canSubmit = isValid && consent && !submitting;

  const handleSubmit = async () => {
    setTouched(true);
    setSubmitError(undefined);
    if (!canSubmit) return;

    const identifier = `+91${digits}`;
    const referralForOtp = detected?.code;

    if (isMockAuthEnabled()) {
      setOtpRequest({
        requestId: 'mock-request-id',
        identifier,
        channel: 'mobile',
        referralCode: referralForOtp ?? null,
      });
      onSendOtp(digits);
      return;
    }

    try {
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode: referralForOtp,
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
    <EnterMobilePage
      footer={
        <EnterMobileFooter
          canSubmit={canSubmit}
          consent={consent}
          loading={submitting}
          showSecureTag
          onConsentChange={setConsent}
          onSubmit={handleSubmit}
        />
      }
      logo={<BmHeaderLogo />}
    >
      <EnterMobileHeading />

      <View className="w-full gap-space-8">
        <MobileNumberInput
          autoFocus
          value={mobile}
          onBlur={() => setTouched(true)}
          onChangeValue={setMobile}
          error={error}
        />
        <SocialProofRow />
      </View>

      {detected ? (
        <InviteCard
          code={detected.code}
          referredByName={detected.referredByName}
          variant="success"
        />
      ) : null}
    </EnterMobilePage>
  );
}
