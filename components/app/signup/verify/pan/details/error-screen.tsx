import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { Text, View } from 'react-native';

export interface PanErrorScreenProps {
  title?: string;
  actionLabel?: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

export function PanErrorScreen({
  title = 'PAN details unavailable',
  actionLabel = 'Try again',
  message,
  retrying,
  onRetry,
}: PanErrorScreenProps) {
  return (
    <Page>
      <PageHeader faqPage={FAQPage.SIGNUP_PAN} />
      <View className="flex-1 items-center justify-center gap-2">
        <Text
          className={
            'text-center font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary'
          }
        >
          {title}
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
          {actionLabel}
        </Button>
      </PageFooter>
    </Page>
  );
}
