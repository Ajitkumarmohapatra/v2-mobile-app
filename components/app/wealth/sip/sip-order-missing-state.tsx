import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { Page } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { homeRoute } from '@/lib/routes';

export function SipOrderMissingState() {
  const { onBack } = useScreenBack(homeRoute());

  return (
    <Page className="bg-bg-page">
      <FeedbackState
        actionLabel="Go to dashboard"
        description="Open this SIP from your dashboard so we continue the right one."
        title="We lost track of this SIP"
        onAction={onBack}
      />
    </Page>
  );
}
