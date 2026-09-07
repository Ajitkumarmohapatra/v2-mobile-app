import { TransactionTone } from '@/api/types/wealth';
import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';
import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { cn } from '@/lib/utils';
import { toneChipClass, toneTextClass } from '@/lib/wealth/transaction-display';
import { Hourglass } from 'lucide-react-native';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = remoteImageSource(RemoteImage.InvestmentSuccessBadge);

const BADGE_SIZE = 128;

function StatusBadge({ tone }: { tone: TransactionTone | null }) {
  if (tone === TransactionTone.SUCCESS) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={SUCCESS_BADGE}
        style={{ height: BADGE_SIZE, width: BADGE_SIZE }}
      />
    );
  }

  if (tone === TransactionTone.ERROR) {
    return <InvestmentFailedBadge height={BADGE_SIZE} width={BADGE_SIZE} />;
  }

  return (
    <View
      className={cn(
        'items-center justify-center rounded-full border',
        toneChipClass(tone),
      )}
      style={{ height: BADGE_SIZE, width: BADGE_SIZE }}
    >
      <NativeWindLucideIcon
        className={toneTextClass(tone)}
        icon={Hourglass}
        size={44}
        strokeWidth={1.6}
      />
    </View>
  );
}

export interface TransactionStatusHeroProps {
  statusLabel: string;
  tone: TransactionTone | null;
  amount: string;
  headline?: string | null;
}

export function TransactionStatusHero({
  statusLabel,
  tone,
  amount,
  headline,
}: TransactionStatusHeroProps) {
  const verdict = headline?.trim() || statusLabel.trim();

  return (
    <View className="w-full items-center gap-3">
      <StatusBadge tone={tone} />

      <View className="w-full items-center gap-1">
        <Text
          className={cn(
            'text-center font-mulish-bold text-mobile-heading-2 leading-[130%]',
            toneTextClass(tone),
          )}
        >
          <Numerals className="font-mulish-bold">{verdict}</Numerals>
        </Text>
        <Text className="text-center font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
          {amount}
        </Text>
      </View>
    </View>
  );
}
