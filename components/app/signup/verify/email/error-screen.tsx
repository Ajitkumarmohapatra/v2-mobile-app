import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

export interface EmailOtpErrorScreenProps {
  message: string;
  retrying?: boolean;
  onRetry: () => void;
}

/** Blocking profile-load failure with retry. */
export function EmailOtpErrorScreen({
  message,
  retrying = false,
  onRetry,
}: EmailOtpErrorScreenProps) {
  return (
    <Page>
      <PageHeader
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
      />
      <View className="flex-1 items-center justify-center gap-space-8">
        <Text
          className={
            'text-center font-helvetica-medium text-mobile-heading-2 leading-[24px] text-text-primary'
          }
        >
          Email details unavailable
        </Text>
        <Text
          className={
            'text-center font-helvetica text-mobile-body-text leading-[14px] text-text-secondary'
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
