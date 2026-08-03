import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

export interface EmailOtpErrorScreenProps {
  message: string;
  retrying?: boolean;
  onRetry: () => void;
}

/**
 * Blocking profile-load failure with retry.
 *
 * No back control: the email step itself does not offer one, so an error state
 * inventing one would exit a gated step the user is only bounced back into.
 */
export function EmailOtpErrorScreen({
  message,
  retrying = false,
  onRetry,
}: EmailOtpErrorScreenProps) {
  return (
    <Page>
      <PageHeader />
      <View className="flex-1 items-center justify-center gap-space-8">
        <Text
          className={
            'text-center font-helvetica-medium text-mobile-heading-2 leading-[100%] text-text-primary'
          }
        >
          Email details unavailable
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
