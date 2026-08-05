import { Text, View } from 'react-native';

import { FeedbackState } from '@/components/app/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useBorrowUnlock } from '@/hooks/borrow/unlock';
import { useScreenBackHandler } from '@/hooks/shared';

export default function BorrowUnlockScreen() {
  return (
    <ErrorBoundary flow="borrow_unlock" screen="unlock">
      <BorrowUnlockScreenBody />
    </ErrorBoundary>
  );
}

function BorrowUnlockScreenBody() {
  const unlock = useBorrowUnlock();
  // Landed here from bank setup, which is finished — there is no step to go
  // back to, and back must not close the app.
  useScreenBackHandler(null);

  if (unlock.loading) {
    return (
      <Page>
        <PageHeader logo={true} />
        <View className="w-full flex-1 justify-center gap-4 px-6">
          <CardSkeleton height={8} />
          <CardSkeleton height={5} />
        </View>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader logo={true} />
      <View className="w-full flex-1 items-center justify-center gap-2 px-6">
        {unlock.error ? (
          <FeedbackState
            actionLabel="Try Again"
            description={unlock.error}
            loading={unlock.retrying}
            title="Couldn't continue"
            onAction={unlock.retry}
          />
        ) : (
          <>
            <Text className="text-center font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              Unlock your credit line
            </Text>
            <Text className="text-center text-mobile-body-text leading-[150%] text-text-secondary">
              Your bank account is linked. We&apos;ll use your mutual fund
              portfolio to unlock an eligible credit line.
            </Text>
          </>
        )}
      </View>
    </Page>
  );
}
