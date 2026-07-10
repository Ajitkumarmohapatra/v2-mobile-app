import { AppButton } from '@/components/ui/button/button';
import { ConsentText } from '@/components/ui/text/consent-text';
import { TrustFooter } from '@/components/ui/trust/trust-footer';

export interface EnterMobileFooterProps {
  consent: boolean;
  onConsentChange: (checked: boolean) => void;
  canSubmit: boolean;
  loading?: boolean;
  onSubmit: () => void;
  /** Figma `4961:49183` hides the third compliance tag when referral is validated. */
  showSecureTag?: boolean;
}

/** BM Design `4960:20811` — trust row, consent, Send OTP CTA. */
export function EnterMobileFooter({
  consent,
  onConsentChange,
  canSubmit,
  loading = false,
  onSubmit,
  showSecureTag = true,
}: EnterMobileFooterProps) {
  return (
    <>
      <TrustFooter showSecureTag={showSecureTag} />
      <ConsentText
        checked={consent}
        onCheckedChange={onConsentChange}
        onPrivacyPress={() => {}}
        onTermsPress={() => {}}
      />
      <AppButton
        disabled={!canSubmit}
        loading={loading}
        showTrailingArrow
        size="large"
        onPress={onSubmit}
      >
        Send OTP
      </AppButton>
    </>
  );
}
