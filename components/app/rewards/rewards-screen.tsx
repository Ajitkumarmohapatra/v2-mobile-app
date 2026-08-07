import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { HomeBottomNav } from '@/components/app/home/home-bottom-nav';
import { HomeAvatarButton } from '@/components/app/home/home-header';
import { CoinShadow } from '@/components/app/rewards/coin-shadow';
import { ReferralCodeCard } from '@/components/app/rewards/referral-code-card';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { IllustrationImage } from '@/components/ui-v2/image';
import { Page, PageHeader, PageHeading } from '@/components/ui-v2/page';
import { useReferralInvite } from '@/hooks/rewards';
import { BLINK_COIN_SOURCE } from '@/lib/assets';
import { REWARDS_FAQ_ITEMS } from '@/lib/rewards';
import { Check, Copy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

const FLOW = 'rewards';
/** Keep in step with the coin's `h-48 w-48` — the shadow sizes off it. */
const COIN_SIZE = 192;

function RewardsFlow() {
  const invite = useReferralInvite();
  const [helpVisible, setHelpVisible] = useState(false);
  const linkCopied = invite.copied === 'link';

  return (
    <>
      <Page bottomClearance="navigation">
        <PageHeader
          bottomBorder
          leftContent={<HomeAvatarButton />}
          rightContent={
            <IconButton
              variant="help"
              onPress={() => {
                logEvent(ANALYTICS_EVENT_NAMES.REWARDS_HELP_OPENED);
                setHelpVisible(true);
              }}
            />
          }
        />
        <View className="w-full gap-12">
          <View className="mt-6 w-full flex-1 gap-6">
            <View className="w-full flex-1 items-center justify-center gap-4">
              <IllustrationImage
                accessibilityLabel="BlinkMoney coin"
                aspectRatio={1}
                containerClassName="max-h-48 max-w-48"
                priority="high"
                source={BLINK_COIN_SOURCE}
              />
              <CoinShadow />
            </View>
            <PageHeading
              className="text-center"
              highlightedText="Refer your friends"
              leadingText="Invest together."
            />
          </View>
          <View className="w-full flex-1 gap-6">
            {invite.hasCode ? (
              <ReferralCodeCard
                code={invite.code}
                copied={invite.copied === 'code'}
                onCopy={() => void invite.copy('code')}
              />
            ) : null}
            <View className="w-full gap-2">
              <Button
                size="md"
                status={invite.sharing ? 'loading' : 'default'}
                widthStyle="fill"
                onPress={() => void invite.share()}
              >
                Invite friends
              </Button>
              <Button
                icon={linkCopied ? Check : Copy}
                size="md"
                variant="secondary"
                widthStyle="fill"
                onPress={() => void invite.copy('link')}
              >
                {linkCopied ? 'Link copied' : 'Copy unique link'}
              </Button>
            </View>
          </View>
        </View>
      </Page>

      <HomeBottomNav activeTab="rewards" />
      <HelpDrawer
        items={REWARDS_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        subtitle="Everything about referring a friend, in plain words"
        supportContext={{ flow: FLOW, screen: 'rewards' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

export default function RewardsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="rewards">
      <RewardsFlow />
    </ErrorBoundary>
  );
}
