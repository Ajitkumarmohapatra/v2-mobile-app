import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useMandateFlow } from '@/hooks/wealth/sip/bank-account/mandate';

export default function MandateScreen() {
  const flow = useMandateFlow();
  useEffect(() => {
    if (!flow.nextRoute) return;
    const timer = setTimeout(() => router.replace(flow.nextRoute!), 1200);
    return () => clearTimeout(timer);
  }, [flow.nextRoute]);

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader pageName="Set up AutoPay" />
      {flow.loading ? (
        <View className="bg-bg-muted h-40 w-full animate-pulse rounded-small-card" />
      ) : (
        <View className="gap-space-12 rounded-small-card bg-bg-card p-space-24">
          <Text className="font-mulish-bold text-xl text-text-primary">
            {flow.approved
              ? 'AutoPay approved'
              : flow.failed
                ? 'AutoPay was not approved'
                : flow.pending
                  ? 'Waiting for bank confirmation'
                  : 'Create your SIP AutoPay mandate'}
          </Text>
          <Text className="text-text-secondary">
            {flow.failureReason ??
              (flow.pending
                ? 'Complete the authorization with your bank. We will keep checking securely.'
                : 'Your bank will authorize recurring SIP payments. Closing the bank page does not mark it successful.')}
          </Text>
        </View>
      )}
      {flow.error ? (
        <Text className="text-semantic-error">{flow.error}</Text>
      ) : null}
      <PageFooter>
        {(!flow.approved && !flow.pending) || flow.error ? (
          <Button
            size="lg"
            widthStyle="fill"
            status={flow.loading ? 'disabled' : 'default'}
            onPress={() => void flow.retry()}
          >
            {flow.error || flow.failed ? 'Retry' : 'Continue to bank'}
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}
