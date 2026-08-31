import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { Page } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { homeRoute } from '@/lib/routes';

export interface SipOrderMissingStateProps {
  isSip?: boolean;
}

export function SipOrderMissingState({
  isSip = true,
}: SipOrderMissingStateProps = {}) {
  const { onBack } = useScreenBack(homeRoute());

  return (
    <Page className="bg-bg-page">
      <FeedbackState
        actionLabel="Go to dashboard"
        description={
          isSip
            ? 'Open this SIP from your dashboard so we continue the right one.'
            : 'Open this investment from your dashboard so we continue the right one.'
        }
        title={
          isSip
            ? 'We lost track of this SIP'
            : 'We lost track of this investment'
        }
        onAction={onBack}
      />
    </Page>
  );
}
