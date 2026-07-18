import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useDigilockerFlow } from '@/hooks/wealth/sip/digilocker';
import { ROUTES } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

export default function DigilockerScreen() {
  const flow = useDigilockerFlow();
  const [authorised, setAuthorised] = useState(false);

  useEffect(() => {
    if (!flow.complete) return;
    const timer = setTimeout(() => router.replace(ROUTES.investConfirm), 1000);
    return () => clearTimeout(timer);
  }, [flow.complete]);

  const heading = flow.complete
    ? 'Identity verified'
    : flow.failed
      ? 'KYC not completed'
      : flow.polling
        ? 'Checking DigiLocker status'
        : 'Verify with DigiLocker';

  // Show the consent + CTA only when there's an actionable start/retry.
  const showConsent = !flow.complete && !flow.polling;

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader pageName="Verify identity" />

      {flow.loading ? (
        <CardSkeleton height={14} />
      ) : (
        <View className="gap-space-16 rounded-small-card bg-bg-card p-space-24">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            {heading}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            DigiLocker securely shares your identity documents for KYC. Success
            is confirmed only after the backend verifies it — closing the
            DigiLocker page does not complete it.
          </Text>
          {showConsent ? (
            <Button
              variant={authorised ? 'default' : 'secondary'}
              onPress={() => setAuthorised((v) => !v)}
            >
              {authorised
                ? 'Consent provided'
                : 'I consent to DigiLocker verification'}
            </Button>
          ) : null}
        </View>
      )}

      {flow.error ? (
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-semantic-error',
          })}
        >
          {flow.error}
        </Text>
      ) : null}

      <PageFooter>
        {showConsent ? (
          <Button
            size="lg"
            status={!authorised || flow.loading ? 'disabled' : 'default'}
            widthStyle="fill"
            onPress={() => void flow.start()}
          >
            {flow.failed || flow.error ? 'Retry' : 'Continue to DigiLocker'}
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}
