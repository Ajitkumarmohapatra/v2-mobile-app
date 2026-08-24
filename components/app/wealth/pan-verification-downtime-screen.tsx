import { FeedbackState } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter } from '@/components/ui-v2/page';
import { Clock3 } from 'lucide-react-native';
import type { ReactNode } from 'react';

export interface PanVerificationDowntimeScreenProps {
  header: ReactNode;
  retrying: boolean;
  onRetry: () => void;
  onContactSupport: () => void;
}

/** Shared wealth identity outage state; callers keep ownership of retry state. */
export function PanVerificationDowntimeScreen({
  header,
  retrying,
  onRetry,
  onContactSupport,
}: PanVerificationDowntimeScreenProps) {
  return (
    <Page contentClassName="flex-1 justify-center gap-6">
      {header}
      <FeedbackState
        description="This is a temporary issue with our verification service. Your details are saved — please try again later."
        icon={Clock3}
        title="PAN verification is temporarily unavailable"
        tone="warning"
      />
      <PageFooter>
        <Button
          size="lg"
          status={retrying ? 'loading' : 'default'}
          widthStyle="fill"
          onPress={retrying ? undefined : onRetry}
        >
          Try again
        </Button>
        <Button
          size="lg"
          status={retrying ? 'disabled' : 'default'}
          variant="secondary"
          widthStyle="fill"
          onPress={retrying ? undefined : onContactSupport}
        >
          Contact support
        </Button>
      </PageFooter>
    </Page>
  );
}
