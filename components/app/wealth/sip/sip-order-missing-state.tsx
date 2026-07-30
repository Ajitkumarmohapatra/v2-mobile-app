import { router } from 'expo-router';

import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { Page } from '@/components/ui-v2/page';
import { AppRoute, href } from '@/lib/routes';

/**
 * Shown when a SIP setup screen is opened without the investment order it acts
 * on — a stale deep link, a restored route, or a notification with no ID.
 *
 * This is the fail-closed half of dropping the persisted-draft fallback. The old
 * behaviour was to quietly adopt whichever order the draft still held, which
 * meant a bank, mandate or consent step could be completed against a SIP the
 * user was not looking at. Recovering through the dashboard costs a tap and
 * cannot pick the wrong order.
 */
export function SipOrderMissingState() {
  return (
    <Page className="bg-bg-page">
      <FeedbackState
        actionLabel="Go to dashboard"
        description="Open this SIP from your dashboard so we continue the right one."
        title="We lost track of this SIP"
        onAction={() => router.replace(href(AppRoute.Home))}
      />
    </Page>
  );
}
