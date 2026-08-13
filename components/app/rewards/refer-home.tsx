import { HOME_BODY } from '@/components/app/home/home-body';
import { CoinShadow } from '@/components/app/rewards/coin-shadow';
import { ReferralCodeCard } from '@/components/app/rewards/referral-code-card';
import { Button } from '@/components/ui-v2/button';
import { IllustrationImage } from '@/components/ui-v2/image';
import { PageHeading, PageScroll } from '@/components/ui-v2/page';
import { useReferralInvite } from '@/hooks/rewards';
import { BLINK_COIN_SOURCE } from '@/lib/assets';
import { Check, Copy } from 'lucide-react-native';
import { View } from 'react-native';

/** The Refer state of the home shell — `/?tab=refer`. */
export function ReferHome() {
  const invite = useReferralInvite();
  const linkCopied = invite.copied === 'link';

  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-6 py-6">
      <View className="w-full gap-12">
        <View className="w-full flex-1 gap-6">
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
    </PageScroll>
  );
}
