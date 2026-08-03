import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useCancelSipMutation } from '@/api/queries/wealth/useWealthQueries';
import { CancelSuccessScreen } from '@/components/app/wealth/sip/cancel/cancel-success-screen';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { useHaptics } from '@/lib/haptics';
import { logApiError } from '@/lib/observability';

const SUCCESS_REDIRECT_MS = 2500;

function Divider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function ConsequenceItem({
  title,
  subtitle,
  tone = 'error',
}: {
  title: string;
  subtitle: string;
  /** `error` for what is lost, `success` for what survives. */
  tone?: 'error' | 'success';
}) {
  return (
    <View className="w-full gap-0">
      <Text
        className={cn(
          'font-mulish text-mobile-body-text leading-[150%]',
          tone === 'success' ? 'text-semantic-success' : 'text-semantic-error',
        )}
      >
        <Numerals>{title}</Numerals>
      </Text>
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        <Numerals>{subtitle}</Numerals>
      </Text>
    </View>
  );
}

/** Cancel confirmation screen (`5723:21896`). */
function CancelPlanFlow() {
  const {
    sipId,
    dailyAmount = '₹200',
    investedValue = '₹452',
    streakDays = '24',
  } = useLocalSearchParams<{
    sipId?: string;
    dailyAmount?: string;
    investedValue?: string;
    streakDays?: string;
  }>();

  const [acknowledged, setAcknowledged] = useState(false);
  // `confirm` → `success` is a state change, not a route change; the success
  // view auto-continues home.
  const [step, setStep] = useState<'confirm' | 'success'>('confirm');
  const [helpVisible, setHelpVisible] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const cancelMutation = useCancelSipMutation();
  const { success: buzzSuccess, error: buzzError, warning } = useHaptics();
  const investmentOrderId = typeof sipId === 'string' ? sipId.trim() : '';
  // Backing out of a cancellation means keeping the SIP, so it returns to that
  // SIP. With no ID in the route there is no SIP to return to — the screen is
  // already showing its "unavailable" state — and Home is all that is left.
  const { onBack } = useScreenBack(
    investmentOrderId
      ? sipDetailsRoute(investmentOrderId)
      : href(AppRoute.Home),
  );
  const numericDaily = dailyAmount.replace(/[^\d]/g, '') || '200';
  const projectedReturns = `~₹${(Number(numericDaily) * 365).toLocaleString(
    'en-IN',
  )}`;

  useEffect(() => {
    if (step !== 'success') return;
    const timer = setTimeout(() => {
      router.replace(href(AppRoute.Home));
    }, SUCCESS_REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const runCancel = useCallback(async () => {
    if (!investmentOrderId || !acknowledged) return;
    setSubmitError(undefined);
    try {
      const response = await cancelMutation.mutateAsync({ investmentOrderId });
      if (!response.success) throw new Error('Cancellation was not accepted');
      buzzSuccess();
      setStep('success');
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order/cancel',
        flow: 'wealth_sip_cancel',
        screen: 'confirm',
        action: 'cancel',
        safePayload: { acknowledged: true },
      });
      setSubmitError(
        errorCopy(error, {
          api: 'wealth/investment-order/cancel',
          fallback: "Couldn't cancel this SIP. Please try again.",
        }),
      );
      buzzError();
    }
  }, [acknowledged, buzzError, buzzSuccess, cancelMutation, investmentOrderId]);
  const cancel = useSubmitGuard(runCancel);

  if (step === 'success') return <CancelSuccessScreen />;

  if (!investmentOrderId) {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Go back"
          description="Open this SIP again from your dashboard."
          title="SIP unavailable"
          onAction={onBack}
        />
      </Page>
    );
  }

  return (
    <Page className="bg-bg-page" contentClassName="gap-space-24">
      <PageHeader
        pageName="Cancel my plan"
        leftContent={<IconButton variant="back" onPress={onBack} />}
        rightContent={
          <IconButton variant="help" onPress={() => setHelpVisible(true)} />
        }
      />

      <View className="w-full gap-space-8">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          This action is permanant
        </Text>

        <View className="w-full gap-space-8 rounded-small-card border border-border bg-bg-card p-space-16">
          <ConsequenceItem
            subtitle="Cannot be undone - new investments needed to restart"
            title={`Daily ${dailyAmount} payment stops forever`}
          />
          <Divider />
          <ConsequenceItem
            subtitle="Your consecutive investing badge is lost"
            title={`${streakDays}-day streak resets to zero`}
          />
          <Divider />
          <ConsequenceItem
            subtitle={`${dailyAmount}/day x 365 at historical avg. Not guaranteed.`}
            title={`You'll lose potential 12-month returns: ${projectedReturns}`}
          />
          <Divider />
          <ConsequenceItem
            subtitle="Units remain invested. Withdraw any time."
            title={`${investedValue} invested stays safe`}
            tone="success"
          />
        </View>
      </View>

      <PageFooter className="gap-space-16 px-space-16 pb-space-32 pt-space-16">
        <View className="w-full gap-space-16">
          <CheckboxInput
            boxClassName="h-5 w-5 rounded-[4px]"
            checked={acknowledged}
            label={
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
                I understand cancelling is permanent and all future debits will
                stop immediately after processing.
              </Text>
            }
            size="sm"
            onCheckedChange={setAcknowledged}
          />

          <View className="w-full gap-space-8">
            {/*
              This is the "don't cancel" escape, not a pause: it calls no pause
              API and never did. Labelled for what it actually does — leaves the
              SIP running and returns to it.
            */}
            <Button
              // Backing out of the cancellation — navigation, not a confirm.
              haptic={false}
              size="lg"
              status={cancelMutation.isPending ? 'disabled' : 'default'}
              widthStyle="fill"
              onPress={onBack}
            >
              Keep my SIP
            </Button>

            <Pressable
              accessibilityRole="button"
              className={cn(
                'w-full items-center rounded-button border px-space-24 py-space-16',
                acknowledged
                  ? 'border-semantic-error bg-semantic-error-bg'
                  : 'border-border-input bg-bg-elevated',
              )}
              disabled={!acknowledged || cancelMutation.isPending}
              onPress={() => {
                if (!acknowledged) return;
                // Destructive confirm, so it warns on the press. The outcome
                // buzzes separately once the API answers.
                warning();
                void cancel();
              }}
              style={{
                opacity: acknowledged && !cancelMutation.isPending ? 1 : 0.6,
              }}
            >
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-button-text leading-[150%]',
                  acknowledged ? 'text-semantic-error' : 'text-text-tertiary',
                )}
              >
                {cancelMutation.isPending
                  ? 'Cancelling...'
                  : 'Raise a cancellation request'}
              </Text>
            </Pressable>
            {submitError ? (
              <Text className="text-center text-mobile-secondary-text leading-[150%] text-semantic-error">
                {submitError}
              </Text>
            ) : null}
          </View>
        </View>
      </PageFooter>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{ flow: 'wealth_sip_cancel', screen: 'confirm' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </Page>
  );
}

export default function CancelPlanScreen() {
  return (
    <ErrorBoundary flow="wealth_sip_cancel" screen="confirm">
      <CancelPlanFlow />
    </ErrorBoundary>
  );
}
