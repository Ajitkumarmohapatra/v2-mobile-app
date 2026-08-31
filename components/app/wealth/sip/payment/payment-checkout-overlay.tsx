import { InAppWebView } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Dialog } from '@/components/ui-v2/dialog';
import type { MandateLink as PaymentLink } from '@/lib/wealth/mandate-url';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface PaymentCheckoutOverlayProps {
  checkout: PaymentLink;
  failed: boolean;
  stalled: boolean;
  getCompletionParams: (url: string) => Record<string, string> | null;
  onComplete: (params: Record<string, string>) => void;
  onContinueInBrowser: () => void | Promise<void>;
  onDismiss: () => void;
  onExternalAppOpened: () => void;
  onFatalError: (error: Error) => void;
  onCloseFailedAttempt: () => void;
  onReplaceStaleLink: () => void;
}

export function PaymentCheckoutOverlay({
  checkout,
  failed,
  stalled,
  getCompletionParams,
  onComplete,
  onContinueInBrowser,
  onDismiss,
  onExternalAppOpened,
  onFatalError,
  onCloseFailedAttempt,
  onReplaceStaleLink,
}: PaymentCheckoutOverlayProps) {
  return (
    <View className="absolute inset-0 z-20 bg-bg-card">
      <InAppWebView
        getCompletionParams={getCompletionParams}
        returnParamKeys={['investmentOrderId', 'status', 'paymentId']}
        returnScheme="blinkmoney"
        title="Complete payment"
        url={checkout.url}
        onComplete={onComplete}
        onContinueInBrowser={onContinueInBrowser}
        onDismiss={onDismiss}
        onExternalAppOpened={onExternalAppOpened}
        onFatalError={onFatalError}
      />

      <SafeAreaView className="absolute inset-x-0 bottom-0" edges={['bottom']}>
        <View className="w-full gap-2 border-t border-border-subtle bg-bg-card">
          {failed ? (
            <>
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
                This attempt didn&apos;t go through. You can try again on the
                page above, or close this and start a fresh payment.
              </Text>
              <Button
                size="lg"
                variant="secondary"
                widthStyle="fill"
                onPress={onCloseFailedAttempt}
              >
                Close and try again
              </Button>
            </>
          ) : stalled ? (
            <>
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary">
                This page hasn&apos;t moved for a while. It may have expired —
                you can ask for a fresh one.
              </Text>
              <Button
                size="lg"
                variant="secondary"
                widthStyle="fill"
                onPress={onReplaceStaleLink}
              >
                Get a new payment link
              </Button>
            </>
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

export function NewPaymentConfirmationDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose}>
      <View className="gap-4">
        <View className="gap-2">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Start a new payment?
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            A request from us may still be waiting in your UPI app. If you
            approve that one after starting a new one, you could be charged
            twice.
          </Text>
        </View>
        <View className="w-full gap-2">
          <Button
            size="lg"
            variant="secondary"
            widthStyle="fill"
            onPress={onClose}
          >
            Keep waiting
          </Button>
          <Button size="lg" widthStyle="fill" onPress={onConfirm}>
            Get a new link
          </Button>
        </View>
      </View>
    </Dialog>
  );
}
