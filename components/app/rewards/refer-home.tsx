import { HOME_BODY } from '@/components/app/home/home-body';
import { ReferralCodeCard } from '@/components/app/rewards/referral-code-card';
import { ReferralCriteriaSheet } from '@/components/app/rewards/referral-criteria-sheet';
import { ReferralList } from '@/components/app/rewards/referral-list';
import { ReferralSummaryRow } from '@/components/app/rewards/referral-summary-row';
import { Button } from '@/components/ui-v2/button';
import { PageScroll } from '@/components/ui-v2/page';
import { useReferralInvite } from '@/hooks/rewards';
import {
  REFERRAL_EARNED_AMOUNT,
  REFERRAL_ENTRIES,
  REFERRAL_HEADLINE_LEAD,
  REFERRAL_HEADLINE_REWARD,
  REFERRAL_SUBTITLE,
  REFERRAL_SUCCESS_COUNT,
} from '@/lib/rewards';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { Text, View } from 'react-native';

const headlineClass =
  'font-mulish-extrabold text-mobile-heading-1 leading-[110%] text-text-primary';

/** The Refer state of the home shell — `/?tab=refer`. */
export function ReferHome() {
  const invite = useReferralInvite();
  const [criteriaOpen, setCriteriaOpen] = useState(false);

  return (
    <>
      <PageScroll {...HOME_BODY} contentClassName="gap-4 py-6">
        <View className="w-full gap-2">
          {/* Two Texts, not one wrapping heading: the break has to land after
              "Refer a friend." on every width. */}
          <View className="w-full">
            <Text className={headlineClass}>{REFERRAL_HEADLINE_LEAD}</Text>
            <Text className={cn(headlineClass, 'text-text-highlighted-text')}>
              {REFERRAL_HEADLINE_REWARD}
            </Text>
          </View>
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            {REFERRAL_SUBTITLE}
          </Text>
        </View>

        <Button
          className="bg-brand-secondary"
          iconClassName="text-neutrals-white"
          size="md"
          status={invite.sharing ? 'loading' : 'default'}
          textClassName="text-neutrals-white"
          variant="custom"
          widthStyle="fill"
          onPress={() => void invite.share()}
        >
          Invite a friend
        </Button>

        {invite.hasCode ? (
          <ReferralCodeCard
            code={invite.code}
            copied={invite.copied === 'code'}
            onCopy={() => void invite.copy('code')}
            onCriteriaPress={() => setCriteriaOpen(true)}
          />
        ) : null}

        <ReferralSummaryRow
          earned={REFERRAL_EARNED_AMOUNT}
          successful={REFERRAL_SUCCESS_COUNT}
        />

        <ReferralList
          entries={REFERRAL_ENTRIES}
          onInvite={() => void invite.share()}
        />
      </PageScroll>

      <ReferralCriteriaSheet
        visible={criteriaOpen}
        onClose={() => setCriteriaOpen(false)}
      />
    </>
  );
}
