import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  REFERRAL_REWARD_AMOUNT,
  REFERRAL_STATUS_LABEL,
  type ReferralEntry,
} from '@/lib/rewards';
import { Gift } from 'lucide-react-native';
import { Fragment } from 'react';
import { Text, View } from 'react-native';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function ReferralRow({ entry }: { entry: ReferralEntry }) {
  const rewarded = entry.status === 'rewarded';

  return (
    <View className="w-full flex-row items-center gap-3">
      <View className="size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint-light">
        <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-brand-secondary">
          {initials(entry.name)}
        </Text>
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {entry.name}
        </Text>
        <Text
          className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
          numberOfLines={1}
        >
          <Numerals>{REFERRAL_STATUS_LABEL[entry.status]}</Numerals>
        </Text>
      </View>
      <Text
        className={
          rewarded
            ? 'shrink-0 font-mulish-bold text-mobile-body-text leading-[150%] text-semantic-success'
            : 'shrink-0 font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary'
        }
      >
        {rewarded ? (
          <Numerals className="font-mulish-bold">{`+₹${REFERRAL_REWARD_AMOUNT}`}</Numerals>
        ) : (
          'Pending'
        )}
      </Text>
    </View>
  );
}

function ReferralEmptyState({ onInvite }: { onInvite: () => void }) {
  return (
    <View className="w-full items-center gap-2 py-2">
      <View className="mb-1 size-12 items-center justify-center rounded-full bg-brand-tint-light">
        <NativeWindLucideIcon
          className="text-brand-secondary"
          icon={Gift}
          size={22}
        />
      </View>
      <Text className="text-center font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        No referrals yet
      </Text>
      <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        Invite your first friend to start tracking referrals here.
      </Text>
      <View className="w-full pt-2">
        <Button
          size="md"
          variant="secondary"
          widthStyle="fill"
          className="border-brand-secondary"
          textClassName="text-brand-secondary"
          onPress={onInvite}
        >
          Invite your first friend
        </Button>
      </View>
    </View>
  );
}

export interface ReferralListProps {
  entries: ReferralEntry[];
  onInvite: () => void;
}

/** "Your referrals" — the tracked list, or its empty state. */
export function ReferralList({ entries, onInvite }: ReferralListProps) {
  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Your referrals
      </Text>
      <Card
        bg="card"
        border
        className="rounded-xl border-[0.5px]"
        contentClassName="w-full gap-2 px-4 py-3"
        width="fill"
      >
        {entries.length ? (
          entries.map((entry, index) => (
            <Fragment key={entry.id}>
              {index > 0 ? (
                <View className="h-px w-full bg-border-subtle" />
              ) : null}
              <ReferralRow entry={entry} />
            </Fragment>
          ))
        ) : (
          <ReferralEmptyState onInvite={onInvite} />
        )}
      </Card>
    </View>
  );
}
