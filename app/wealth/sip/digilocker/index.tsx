import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useDigilockerFlow } from '@/hooks/wealth/sip/digilocker';
import { ROUTES } from '@/lib/routes';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

export default function DigilockerScreen() {
  const flow = useDigilockerFlow();
  const [authorised, setAuthorised] = useState(false);
  useEffect(() => {
    if (flow.complete) {
      const timer = setTimeout(
        () => router.replace(ROUTES.investConfirm),
        1000,
      );
      return () => clearTimeout(timer);
    }
  }, [flow.complete]);
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader pageName="Verify identity" />
      {flow.loading ? (
        <View className="bg-bg-muted h-56 w-full animate-pulse rounded-small-card" />
      ) : (
        <View className="gap-space-16 rounded-small-card bg-bg-card p-space-24">
          <Text className="font-mulish-bold text-xl text-text-primary">
            {flow.complete
              ? 'Identity verified'
              : flow.polling
                ? 'Checking DigiLocker status'
                : 'Verify with DigiLocker'}
          </Text>
          <Text className="text-text-secondary">
            DigiLocker securely shares your identity documents for KYC. Success
            is confirmed only after the backend verifies it.
          </Text>
          {!flow.complete && !flow.polling ? (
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
        <View className="gap-space-8">
          <Text className="text-semantic-error">{flow.error}</Text>
          <Button onPress={() => void flow.retry()}>Retry status</Button>
        </View>
      ) : null}
      <PageFooter>
        {!flow.complete && !flow.polling ? (
          <Button
            size="lg"
            widthStyle="fill"
            status={!authorised || flow.loading ? 'disabled' : 'default'}
            onPress={() => void flow.start()}
          >
            Continue to DigiLocker
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}
