import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { Text, View } from 'react-native';

export interface PanErrorScreenProps {
  title?: string;
  actionLabel?: string;
  message: string;
  retrying: boolean;
  /** Absent while the screen is still resolving itself. */
  onBack?: () => void;
  onRetry: () => void;
}

export function PanErrorScreen({
  title = 'PAN details unavailable',
  actionLabel = 'Try again',
  message,
  retrying,
  onBack,
  onRetry,
}: PanErrorScreenProps) {
  return (
    <Page>
      <PageHeader
        faqPage={FAQPage.SIGNUP_PAN}
        leftContent={
          onBack ? <IconButton variant="back" onPress={onBack} /> : null
        }
      />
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
