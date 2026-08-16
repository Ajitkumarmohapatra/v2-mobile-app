import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { Text, View } from 'react-native';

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
      <PageHeader faqPage={FAQPage.SIGNUP_EMAIL} />
      <View className="flex-1 items-center justify-center gap-2">
        <Text
          className={
            'text-center font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary'
          }
        >
          Email details unavailable
        </Text>
        <Text
          className={
            'text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary'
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
