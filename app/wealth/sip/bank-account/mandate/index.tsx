import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useMandateFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

export default function MandateScreen() {
  const flow = useMandateFlow();

  useEffect(() => {
    if (!flow.nextRoute) return;
    const timer = setTimeout(() => router.replace(flow.nextRoute!), 1200);
    return () => clearTimeout(timer);
  }, [flow.nextRoute]);

  const heading = flow.approved
    ? 'AutoPay approved'
    : flow.failed
      ? 'AutoPay was not approved'
      : flow.pending
        ? 'Waiting for bank confirmation'
        : 'Create your SIP AutoPay mandate';

  const body =
    flow.failureReason ??
    (flow.pending
      ? 'Complete the authorization with your bank. We keep checking securely — closing the bank page does not mark it done.'
      : 'Your bank authorizes recurring SIP payments. Closing the bank page does not mark it successful.');

  const showCta = (!flow.approved && !flow.pending) || Boolean(flow.error);

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader pageName="Set up AutoPay" />

      {flow.loading ? (
        <CardSkeleton height={10} />
      ) : (
        <View className="gap-space-12 rounded-small-card bg-bg-card p-space-24">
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
            {body}
          </Text>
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
        {showCta ? (
          <Button
            size="lg"
            status={flow.loading ? 'loading' : 'default'}
            widthStyle="fill"
            onPress={() => void flow.retry()}
          >
            {flow.error || flow.failed ? 'Retry' : 'Continue to bank'}
          </Button>
        ) : null}
      </PageFooter>
    </Page>
  );
}
