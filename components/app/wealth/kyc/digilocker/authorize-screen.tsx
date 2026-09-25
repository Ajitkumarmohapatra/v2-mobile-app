import { IconButton } from '@/components/app/_shared';
import { DigilockerStepsCard } from '@/components/app/wealth/sip/digilocker/digilocker-steps-card';
import { IdentityShieldIcon } from '@/components/app/wealth/sip/digilocker/identity-shield-icon';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { Text, View } from 'react-native';

export interface DigilockerAuthorizeScreenProps {
  authorised: boolean;
  error?: string;
  loading?: boolean;
  submitLabel?: string;

  blocked?: boolean;

  onBack: () => void;
  onAuthorisedChange: (authorised: boolean) => void;
  onContinue: () => void;
}

export function DigilockerAuthorizeScreen({
  authorised,
  error,
  loading = false,
  submitLabel = 'Continue to DigiLocker',
  blocked = false,
  onBack,
  onAuthorisedChange,
  onContinue,
}: DigilockerAuthorizeScreenProps) {
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.KYC_DIGILOCKER}
        pageName="Verification"
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />

      <View className="items-center gap-2">
        <IdentityShieldIcon />
        <PageHeading
          className="text-center"
          highlightedText="identity"
          leadingText="Verify your"
        />
        <Text
          className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
          style={{ textAlign: 'center' }}
        >
          SEBI requires a one-time Aadhaar KYC for mutual fund investments.
          We&apos;ll do this securely through DigiLocker.
        </Text>
      </View>

      <DigilockerStepsCard />

      <PageFooter>
        <View className="w-full gap-4">
          {blocked ? null : (
            <CheckboxInput
              checked={authorised}
              boxClassName="h-5 w-5 rounded-[4px]"
              error={error}
              label={
                <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                  I authorise Capline Ventures Pvt. Ltd. (BlinkMoney) to fetch
                  my Aadhaar KYC details from DigiLocker for the purpose of
                  opening my mutual fund account.
                </Text>
              }
              size="md"
              disabled={loading}
              onCheckedChange={onAuthorisedChange}
            />
          )}
          {blocked && error ? (
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-semantic-error">
              {error}
            </Text>
          ) : null}
          <Button
            size="lg"
            widthStyle="fill"
            status={
              loading
                ? 'loading'
                : !blocked && !authorised
                  ? 'disabled'
                  : 'default'
            }
            onPress={onContinue}
          >
            {submitLabel}
          </Button>
          <SecuredNote>Secured by DigiLocker. Government of India</SecuredNote>
        </View>
      </PageFooter>
    </Page>
  );
}
