import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

export interface PanErrorScreenProps {
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

/**
 * Blocking initial-profile error with an explicit retry action.
 *
 * No back control, matching the PAN screen this is a state of: it renders on
 * the first failed load, when there may be nothing behind it at all, and an
 * error state must never offer an exit its parent does not.
 */
export function PanErrorScreen({
  message,
  retrying,
  onRetry,
}: PanErrorScreenProps) {
  return (
    <Page>
      <PageHeader />
      <View className="flex-1 items-center justify-center gap-space-8">
        <Text
          className={
            'text-center font-helvetica-medium text-mobile-heading-2 leading-[100%] text-text-primary'
          }
        >
          PAN details unavailable
        </Text>
        <Text
          className={
            'text-center font-helvetica text-mobile-body-text leading-[125%] text-text-secondary'
          }
        >
          {message}
        </Text>
      </View>
      <PageFooter>
        <Button
          size="lg"
          status={retrying ? 'loading' : 'default'}
          widthStyle="fill"
          onPress={onRetry}
        >
          Try again
        </Button>
      </PageFooter>
    </Page>
  );
}
